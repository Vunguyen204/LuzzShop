const catalogRepository = require("../repositories/chatbotCatalogRepository");
const finderRepository = require("../repositories/paddleFinderRepository");
const { FIELD_LABELS } = require("./paddleAdvisorClaimCatalog");
const { normalize } = require("./paddleAdvisorIntentRouter");
const { catalogSearchTerms, fold, EXACT_SCORE, PHRASE_SCORE } = require("./catalogSearchTerms");

const STOP_WORDS = new Set("tim cho toi minh muon xem san pham vot cay gia con hang het ton kho thong tin chi tiet so sanh voi va cua duoi tren trieu nghin ngan sach pickleball".split(" "));
const words = (value) => normalize(value).replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((word) => word.length > 1 && !STOP_WORDS.has(word));
const productCard = (product) => ({
  product_id: product.product_id, name: product.product_name, slug: product.slug,
  path: `/products/${encodeURIComponent(product.slug)}`, image_url: product.image_url || null,
  price: Number(product.price), total_stock: Number(product.total_stock), data_as_of: new Date().toISOString(),
});
const amountPattern = String.raw`(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(trieu|tr|nghin|ngan|k|vnd|d)?\b`;
const rangePattern = new RegExp(String.raw`\b(?:gia\s+)?tu\s+${amountPattern}\s*(?:den|toi|-)\s*${amountPattern}`);
const boundPattern = new RegExp(String.raw`\b(duoi|tren|toi da|toi thieu|khong qua|gia)\s+${amountPattern}`, "g");
const priceAmount = (digits, unit) => {
  const scale = /^(trieu|tr)$/.test(unit) ? 1_000_000 : /^(nghin|ngan|k)$/.test(unit) ? 1_000 : 1;
  const numeric = scale === 1 && /^\d{1,3}(?:[.,]\d{3})+$/.test(digits)
    ? digits.replace(/[.,]/g, "") : digits.replace(",", ".");
  return Math.round(Number(numeric) * scale);
};

function extractPriceFilter(query) {
  const range = query.match(rangePattern);
  if (range) {
    const [, low, lowUnit, high, highUnit] = range;
    return { query: query.replace(range[0], " "), min: priceAmount(low, lowUnit || highUnit), max: priceAmount(high, highUnit || lowUnit) };
  }
  const filter = {};
  filter.query = query.replace(boundPattern, (whole, operator, digits, unit) => {
    const amount = priceAmount(digits, unit);
    if (!unit && amount < 1_000) return whole;
    if (operator === "tren" || operator === "toi thieu") filter.min = Math.max(filter.min ?? 0, amount);
    else filter.max = Math.min(filter.max ?? Infinity, amount);
    return " ";
  });
  return filter;
}

const parseBudget = (message) => extractPriceFilter(fold(message)).max ?? null;

const categoryIntent = /^(vot(?: pickleball)?|giay(?: pickleball)?|ao|quan|phu kien|trang phuc)(?=[\s:,.!?]|$)/;
const categorySlugs = {
  vot: ["vot-pickleball"], "vot pickleball": ["vot-pickleball"],
  giay: ["giay-pickleball"], "giay pickleball": ["giay-pickleball"],
  ao: ["ao"], quan: ["quan"], "phu kien": ["phu-kien"],
  "trang phuc": ["trang-phuc-pickleball", "ao", "quan"],
};
const categoryKey = (product) => product.category_slug
  || fold(product.category_name || "").match(categoryIntent)?.[1].replace(/^(vot|giay).*$/, "$1-pickleball").replace(/ /g, "-");
const phraseText = (value) => value.replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function searchProducts(message, products) {
  const literal = fold(message.trim()).replace(/[?!]+$/, "");
  const price = extractPriceFilter(literal);
  const stockOnly = /\b(?:con hang|co san)\b/.test(price.query);
  const query = price.query
    .replace(/\b(?:tim|giup|minh|toi|muon|cho|xem|san pham|hang cua|thuong hieu|dang ban|con hang|co san)\b/g, " ")
    .replace(/\s+/g, " ").trim().replace(/^(?:loai|danh muc)\s+/, "");
  const category = query.match(categoryIntent)?.[1];
  const term = query.slice(category?.length ?? 0).replace(/^[\s:,.!?-]+/, "").replace(/[?!.,]+$/, "").trim();
  const { phrase, tokens, required } = catalogSearchTerms(term);
  if (!tokens.length && !category && price.min === undefined && price.max === undefined && !stockOnly) return [];
  if (term && !tokens.length) return [];

  return products.flatMap((product) => {
    if ((product.status != null && Number(product.status) !== 1)
      || (category && !categorySlugs[category].includes(categoryKey(product)))
      || Number(product.price) < (price.min ?? 0) || Number(product.price) > (price.max ?? Infinity)
      || (stockOnly && Number(product.total_stock) <= 0)) return [];
    const name = fold(product.product_name);
    const sku = fold(product.sku || "");
    const fields = [name, sku, fold(product.brand_name || ""), fold(product.category_name || "")].map(phraseText);
    const matches = (text) => fields.some((field) => field.includes(text));
    const exact = sku === literal || name === literal || (Boolean(term) && (sku === term || name === term || name === query));
    const phraseMatch = Boolean(phrase) && matches(phrase);
    if (!exact && !phraseMatch && !required.every(matches)) return [];
    const score = (exact ? EXACT_SCORE : phraseMatch ? PHRASE_SCORE : 0) + tokens.filter(matches).length;
    return [{ product, score }];
  }).sort((a, b) => b.score - a.score || b.product.product_id - a.product.product_id)
    .slice(0, 5).map(({ product }) => product);
}

const createCatalogService = ({ listProducts = catalogRepository.listActiveProducts, listPaddles = finderRepository.findCandidateSnapshot } = {}) => ({
  async catalog() { return listProducts(); },
  resolve(message, products, previousIds = []) {
    const value = normalize(message), tokens = words(message);
    let matches = products.filter((product) => {
      const haystack = normalize(`${product.product_name} ${product.slug} ${product.sku || ""} ${product.brand_name || ""}`);
      return value.includes(normalize(product.product_name)) || value.includes(normalize(product.slug)) || (tokens.length && tokens.filter((token) => haystack.includes(token)).length >= Math.min(2, tokens.length));
    });
    if (!matches.length && /cay (?:nay|do|kia)|san pham (?:nay|do)|hai (?:cay|lua chon)|chung/.test(value)) matches = products.filter((item) => previousIds.includes(item.product_id));
    return matches.slice(0, 5);
  },
  search: searchProducts,
  cards(products) { return products.slice(0, 5).map(productCard); },
  async paddleFacts(productIds) {
    const snapshots = await listPaddles();
    return snapshots.filter((item) => productIds.includes(item.product.product_id)).map((item) => {
      const verifiedSources = (item.sources || []).filter((source) => source.verification_status === "VERIFIED");
      const supported = new Set(verifiedSources.flatMap((source) => source.supported_fields || []));
      const facts = [];
      for (const [field, label] of Object.entries(FIELD_LABELS)) {
        const value = item.spec?.[field];
        if (value !== null && value !== undefined && supported.has(field)) facts.push({ field, label, value: Number(value), unit: field.endsWith("_g") ? "g" : field.endsWith("_mm") ? "mm" : null });
      }
      return { product: item.product, facts, evidence_ids: verifiedSources.map((source) => Number(source.paddle_spec_source_id || source.source_id)) };
    });
  },
});

module.exports = { createCatalogService, parseBudget, productCard };
