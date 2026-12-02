const finderService = require("./paddleFinderService");
const { createAdvisorService } = require("./paddleAdvisorService");
const { ADVISOR_CONFIG } = require("../config/paddleAdvisorConfig");
const { CHATBOT_CONFIG } = require("../config/chatbotConfig");
const { OllamaIntentProvider } = require("../providers/ollamaIntentProvider");
const { routeChatbotIntent, ADVISOR_TO_CHATBOT } = require("./chatbotIntentRouter");
const { createCatalogService } = require("./chatbotCatalogService");
const { extractFinderAnswers, missingFinderFields, LABELS } = require("./chatbotFinderDraftService");
const { ChatbotSessionStore } = require("./chatbotSessionStore");
const crypto = require("node:crypto");
const { recommendationAnalyticsService } = require("./recommendationAnalyticsService");
const { recommendationHistory } = require("./recommendationHistoryService");

class ChatbotServiceError extends Error {
  constructor(code, message, status = 500, details = {}) { super(message); this.name = "ChatbotServiceError"; this.code = code; this.status = status; this.details = details; }
}

const defaultStore = new ChatbotSessionStore(CHATBOT_CONFIG.session);
const defaultProvider = CHATBOT_CONFIG.ollamaEnabled && ADVISOR_CONFIG.ollama.enabled
  ? new OllamaIntentProvider(ADVISOR_CONFIG.ollama) : null;
const safeSuggested = (id, text) => ({ id, text });
const fallbackObject = (reason) => ({ reason, retryable: false });

const createChatbotService = ({
  config = CHATBOT_CONFIG, store = defaultStore, catalogService = createCatalogService(),
  recommend = finderService.recommend, intentProvider = defaultProvider, analytics = recommendationAnalyticsService,
} = {}) => {
  const advisor = createAdvisorService({ recommend, provider: null, config: { ...ADVISOR_CONFIG, enabled: true } });
  const responseBase = (session, ownerToken, intent, mode = "DETERMINISTIC") => ({
    status: "OK",
    session: { id: session.id, owner_token: ownerToken || undefined, expires_in_seconds: Math.max(0, Math.floor((config.session.idleTtlMs - (Date.now() - session.lastSeenAt)) / 1000)), turn: session.turn + 1 },
    intent, reply: { text: "", format: "PLAIN_TEXT" }, products: [], suggested_questions: [],
    recommendation: { context_fingerprint: null, algorithm_version: null, product_ids: [] },
    references: { claim_ids: [], product_ids: [], evidence_ids: [] }, mode,
    provider: { type: mode === "LOCAL_AI" ? "OLLAMA" : "NONE", model: mode === "LOCAL_AI" ? ADVISOR_CONFIG.ollama.model : null },
    fallback: null, limitations: [],
  });

  const clarify = (base, text, requiredFields = []) => ({ ...base, status: "CLARIFICATION_REQUIRED", reply: { text, format: "PLAIN_TEXT" }, required_fields: requiredFields });
  const resolveIntent = async (message, routed, catalogMatches) => {
    if (routed.resolved || catalogMatches.length) {
      return { intent: routed.resolved ? routed.intent : "PRODUCT_SEARCH", mode: "DETERMINISTIC", fallback: null };
    }
    if (!config.ollamaEnabled || !intentProvider) return { intent: "CLARIFICATION", mode: "TEMPLATE_FALLBACK", fallback: "INTENT_UNRESOLVED" };
    try {
      const result = await intentProvider.classifyIntent({ question: message }, { signal: AbortSignal.timeout(ADVISOR_CONFIG.limits.providerTimeoutMs) });
      const mapped = ADVISOR_TO_CHATBOT[result.intent];
      if (!mapped || result.clarification_required) return { intent: "CLARIFICATION", mode: "TEMPLATE_FALLBACK", fallback: "CLARIFICATION_REQUIRED" };
      return { intent: mapped, mode: "LOCAL_AI", fallback: null };
    } catch (error) { return { intent: "CLARIFICATION", mode: "TEMPLATE_FALLBACK", fallback: error.code || "LOCAL_PROVIDER_UNAVAILABLE" }; }
  };

  const resolveSingle = (catalogService, message, products, session) => {
    const matches = catalogService.resolve(message, products, session.lastProductIds);
    return matches.length === 1 ? { product: matches[0] } : { matches };
  };

  const handle = async (input, ownerToken, user) => {
    if (!config.enabled) throw new ChatbotServiceError("CHATBOT_DISABLED", "Chatbot hiện chưa được bật", 503);
    const acquired = store.acquire(input.session_id, ownerToken);
    const { session } = acquired;
    const duplicate = store.duplicate(session, input.client_message_id);
    if (duplicate) {
      if (!duplicate.history_id || duplicate.historyOwner === user?.user_id) return duplicate;
      const response = { ...duplicate };
      delete response.history_id;
      return response;
    }
    const products = await catalogService.catalog();
    const routed = routeChatbotIntent(input.message);
    const catalogMatches = !routed.resolved || routed.intent === "PRODUCT_SEARCH"
      ? catalogService.search(input.message, products) : [];
    const route = await resolveIntent(input.message, routed, catalogMatches);
    const base = responseBase(session, acquired.ownerToken, route.intent, route.mode);
    if (route.fallback) base.fallback = fallbackObject(route.fallback);
    let response;

    if (route.intent === "GREETING") {
      response = { ...base, reply: { text: "Xin chào! Tôi có thể tìm sản phẩm, kiểm tra giá/tồn kho, giải thích thông số và hỗ trợ chọn vợt Pickleball.", format: "PLAIN_TEXT" }, suggested_questions: [safeSuggested("find_paddle", "Tìm vợt phù hợp"), safeSuggested("search_products", "Tìm sản phẩm đang bán")] };
    } else if (route.intent === "PRODUCT_SEARCH") {
      const found = catalogMatches; session.lastProductIds = found.map((item) => item.product_id);
      response = found.length ? { ...base, reply: { text: `Tìm thấy ${found.length} sản phẩm phù hợp trong dữ liệu hiện hành.`, format: "PLAIN_TEXT" }, products: catalogService.cards(found), references: { ...base.references, product_ids: session.lastProductIds } }
        : clarify(base, "Chưa tìm thấy sản phẩm phù hợp. Bạn có thể nói rõ tên, thương hiệu hoặc ngân sách.", ["keyword"]);
    } else if (["PRODUCT_PRICE", "PRODUCT_AVAILABILITY", "PRODUCT_DETAIL"].includes(route.intent)) {
      const resolved = resolveSingle(catalogService, input.message, products, session);
      if (!resolved.product) response = clarify(base, resolved.matches?.length > 1 ? "Có nhiều sản phẩm khớp. Vui lòng nói rõ tên sản phẩm." : "Bạn muốn xem sản phẩm nào?", ["product"]);
      else {
        const product = resolved.product; session.lastProductIds = [product.product_id]; const card = catalogService.cards([product])[0];
        const text = route.intent === "PRODUCT_PRICE" ? `${product.product_name} hiện có giá ${Number(product.price).toLocaleString("vi-VN")} ₫.`
          : route.intent === "PRODUCT_AVAILABILITY" ? `${product.product_name} hiện ${product.total_stock > 0 ? `còn ${product.total_stock} sản phẩm` : "hết hàng"}.`
            : `Đây là thông tin hiện hành của ${product.product_name}.`;
        response = { ...base, reply: { text, format: "PLAIN_TEXT" }, products: [card], references: { ...base.references, product_ids: [product.product_id] } };
      }
    } else if (route.intent === "SPEC_EXPLANATION") {
      const resolved = resolveSingle(catalogService, input.message, products, session);
      if (!resolved.product) response = clarify(base, "Bạn muốn xem thông số của cây vợt nào?", ["product"]);
      else {
        const [snapshot] = await catalogService.paddleFacts([resolved.product.product_id]);
        if (!snapshot || !snapshot.facts.length) response = { ...base, status: "OK", reply: { text: `${resolved.product.product_name}: Chưa có dữ liệu thông số đã xác minh.`, format: "PLAIN_TEXT" }, products: catalogService.cards([resolved.product]), limitations: ["Chỉ hiển thị thông số có nguồn VERIFIED hỗ trợ."] };
        else response = { ...base, reply: { text: snapshot.facts.map((fact) => `${fact.label}: ${fact.value}${fact.unit ? ` ${fact.unit}` : ""}`).join("; "), format: "PLAIN_TEXT" }, products: catalogService.cards([resolved.product]), references: { claim_ids: snapshot.facts.map((fact) => `fact:${resolved.product.product_id}:${fact.field}`), product_ids: [resolved.product.product_id], evidence_ids: snapshot.evidence_ids } };
      }
    } else if (route.intent === "PRODUCT_COMPARISON") {
      let matches = catalogService.resolve(input.message, products, session.lastProductIds);
      if (matches.length < 2 && session.lastProductIds.length >= 2) matches = products.filter((item) => session.lastProductIds.includes(item.product_id)).slice(0, 3);
      if (matches.length < 2) response = clarify(base, "Hãy nêu rõ 2–3 sản phẩm cần so sánh.", ["product_ids"]);
      else {
        const facts = await catalogService.paddleFacts(matches.map((item) => item.product_id)); session.lastProductIds = matches.map((item) => item.product_id);
        const lines = matches.map((product) => { const item = facts.find((row) => row.product.product_id === product.product_id); return `${product.product_name}: ${Number(product.price).toLocaleString("vi-VN")} ₫, tồn ${product.total_stock}${item?.facts.length ? `, ${item.facts.slice(0, 3).map((fact) => `${fact.label} ${fact.value}${fact.unit || ""}`).join(", ")}` : ", chưa có thông số xác minh"}`; });
        response = { ...base, reply: { text: lines.join(" | "), format: "PLAIN_TEXT" }, products: catalogService.cards(matches), references: { claim_ids: [], product_ids: session.lastProductIds, evidence_ids: [...new Set(facts.flatMap((item) => item.evidence_ids))] }, limitations: ["So sánh chỉ dùng giá, tồn kho và thông số đã xác minh; không tạo điểm mới."] };
      }
    } else if (route.intent === "PADDLE_RECOMMENDATION") {
      Object.assign(session.draftAnswers, extractFinderAnswers(input.message));
      const missing = missingFinderFields(session.draftAnswers);
      if (missing.length) response = clarify(base, `Cần thêm: ${missing.map((field) => LABELS[field]).join(", ")}. Tôi không tự điền câu trả lời còn thiếu.`, missing);
      else {
        session.analyticsRecommendationId ||= crypto.randomUUID();
        const tracking = { recommendation_id: session.analyticsRecommendationId, run_id: crypto.randomUUID(), source: "CHATBOT" };
        await analytics.safeStart(tracking);
        const recommendation = await recommend({ answers: { ...session.draftAnswers }, top_k: 3 });
        const historyId = await recommendationHistory.safeRecord(user, "CHATBOT", input.client_message_id, recommendation);
        await analytics.safeComplete({ ...tracking, answers: { ...session.draftAnswers }, top_k: 3, algorithm_version: recommendation.algorithm.version, results: recommendation.results.map(({ product_id, rank }) => ({ product_id, rank })) });
        session.finderContext = { answers: { ...session.draftAnswers }, fingerprint: recommendation.context_fingerprint };
        session.lastProductIds = recommendation.results.map((item) => item.product_id);
        response = { ...base, reply: { text: recommendation.results.length ? "Đây là các lựa chọn do Paddle Finder xếp hạng từ sáu tiêu chí đã xác nhận." : recommendation.empty_result?.message || "Chưa có lựa chọn phù hợp.", format: "PLAIN_TEXT" }, products: recommendation.results.map((item) => ({ product_id: item.product_id, name: item.product_name, slug: item.slug, path: `/products/${encodeURIComponent(item.slug)}`, image_url: item.image_url, price: item.price, total_stock: item.total_stock, data_as_of: new Date().toISOString() })), recommendation: { context_fingerprint: recommendation.context_fingerprint, algorithm_version: recommendation.algorithm.version, product_ids: session.lastProductIds }, analytics: { recommendation_id: tracking.recommendation_id, run_id: tracking.run_id }, references: { ...base.references, product_ids: session.lastProductIds }, limitations: recommendation.limitations };
        if (recommendation.empty_result?.code === "INSUFFICIENT_PREFERENCES") {
          response = clarify(response, recommendation.empty_result.message, ["primary_priority", "weight_preference"]);
          response.suggested_questions = [
            safeSuggested("prefer_lighter_paddle", "Tư vấn vợt nhẹ hơn"),
            safeSuggested("prefer_reach", "Tư vấn vợt ưu tiên tầm với"),
          ];
        }
        if (historyId) {
          response.history_id = historyId;
          Object.defineProperty(response, "historyOwner", { value: user.user_id });
        }
      }
    } else if (route.intent === "FINDER_RESULT_EXPLANATION") {
      const context = input.page_context.type === "PADDLE_FINDER_RESULT" ? { answers: input.page_context.answers, fingerprint: input.page_context.context_fingerprint } : session.finderContext;
      if (!context) response = clarify(base, "Hãy chạy Paddle Finder hoặc cung cấp ngữ cảnh kết quả hiện tại trước.", ["finder_context"]);
      else {
        try {
          const explained = await advisor.advise({ question: "Vì sao cây đầu tiên phù hợp?", answers: context.answers, top_k: 3, context_fingerprint: context.fingerprint });
          response = { ...base, reply: { text: explained.answer || "Chưa đủ dữ liệu để giải thích.", format: "PLAIN_TEXT" }, recommendation: { context_fingerprint: explained.context.context_fingerprint, algorithm_version: explained.context.algorithm_version, product_ids: explained.context.result_product_ids }, references: { claim_ids: explained.references.claims.map((item) => item.claim_id), product_ids: explained.references.product_ids, evidence_ids: explained.references.evidence_ids }, limitations: explained.limitations };
        } catch (error) { if (error.code === "CONTEXT_CHANGED") throw new ChatbotServiceError("CONTEXT_CHANGED", error.message, 409, error.details); throw error; }
      }
    } else if (route.intent === "PICKLEBALL_KNOWLEDGE") {
      response = { ...base, status: "OUT_OF_SCOPE", reply: { text: "Kho kiến thức Pickleball được phê duyệt chưa được cấu hình. Tôi không tự tạo nội dung thay thế.", format: "PLAIN_TEXT" }, limitations: ["Chưa có corpus kiến thức versioned."] };
    } else if (route.intent === "STORE_POLICY") {
      response = { ...base, status: "OUT_OF_SCOPE", reply: { text: "Nội dung chính sách chính thức chưa được cấu hình cho chatbot. Vui lòng xem trang chính sách hoặc liên hệ LuzzShop.", format: "PLAIN_TEXT" }, limitations: ["Chưa có policy corpus được phê duyệt."] };
    } else if (route.intent === "OUT_OF_SCOPE") {
      response = { ...base, status: "OUT_OF_SCOPE", reply: { text: "Tôi chỉ hỗ trợ đọc dữ liệu sản phẩm, Paddle Finder và nội dung đã được phê duyệt; không thể sửa dữ liệu, tạo đơn hoặc thực thi lệnh.", format: "PLAIN_TEXT" } };
    } else response = clarify(base, "Bạn muốn tìm sản phẩm, xem giá/tồn kho, thông số hay tư vấn chọn vợt?", ["intent"]);

    store.remember(session, input.client_message_id, response); return response;
  };

  const reset = (sessionId, ownerToken) => {
    const created = store.reset(sessionId, ownerToken);
    return { status: "OK", session: { id: created.session.id, owner_token: created.ownerToken, expires_in_seconds: Math.floor(config.session.idleTtlMs / 1000), turn: 0 } };
  };
  return { handle, reset, store };
};

module.exports = { ChatbotServiceError, createChatbotService, chatbotService: createChatbotService() };
