const catalogRepository = require("../repositories/chatbotCatalogRepository");
const finderRepository = require("../repositories/paddleFinderRepository");
const { FIELD_LABELS } = require("./paddleAdvisorClaimCatalog");
const { normalize } = require("./paddleAdvisorIntentRouter");
const { catalogSearchTerms, fold, EXACT_SCORE, PHRASE_SCORE } = require("./catalogSearchTerms");

const STOP_WORDS = new Set("tim cho toi minh muon xem san pham vot cay gia con hang het ton kho thong tin chi tiet so sanh voi va cua duoi tren trieu nghin ngan sach pickleball bao nhieu khong nay do kia trong luong dai rong day".split(" "));
const words = (value) => normalize(value).replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((word) => word.length > 1 && !STOP_WORDS.has(word));
const productCard = (product) => ({
  product_id: product.product_id, name: product.product_name, slug: product.slug,
  path: `/products/${encodeURIComponent(product.slug)}`, image_url: product.image_url || null,
  price: Number(product.price), total_stock: Number(product.total_stock), data_as_of: new Date().toISOString(),
});
const amountPattern = String.raw`(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(trieu|tr|nghin|ngan|k|vnd|d)?\b`;
const rangePattern = new RegExp(String.raw`\b(?:gia\s+)?tu\s+${amountPattern}\s*(?:den|toi|-)\s*${amountPattern}`);
const boundPattern = new RegExp(String.raw`\b(duoi|tren|toi da|toi thieu|khong qua|ngan sach|gia)\s+${amountPattern}`, "g");
const priceAmount = (digits, unit) => {
  const scale = /^(trieu|tr)$/.test(unit) ? 1_000_000 : /^(nghin|ngan|k)$/.test(unit) ? 1_000 : 1;
  const numeric = scale === 1 && /^\d{1,3}(?:[.,]\d{3})+$/.test(digits)
    ? digits.replace(/[.,]/g, "") : digits.replace(",", ".");
  return Math.round(Number(numeric) * scale);
};

function extractPriceFilter(query) {
  query = query.replace(/\bngan sach\s+(?=(?:duoi|toi da|khong qua|tu)\s+\d)/g, "");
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
const compactThickness = (value) => value.replace(/\b(\d+)\s+mm\b/g, "$1mm");
const phraseText = (value) => compactThickness(value.replace(/[^\p{L}\p{N}]+/gu, " ").trim());
const containsPhrase = (field, phrase) => Boolean(phrase) && ` ${field} `.includes(` ${phrase} `);

function searchProducts(message, products) {
  const literal = fold(message.trim()).replace(/[?!]+$/, "");
  if (!/[a-z]/.test(literal)) return [];
  const price = extractPriceFilter(literal);
  const stockOnly = /\b(?:con hang|co san)\b/.test(price.query);
  const activeOnly = /\bdang ban\b/.test(price.query);
  const query = price.query
    .replace(/\b(?:tim|giup|minh|toi|muon|cho|xem|san pham|hang cua|thuong hieu|dang ban|(?:dang )?con hang|co san)\b/g, " ")
    .replace(/\s+/g, " ").trim().replace(/^(?:loai|danh muc)\s+/, "");
  const category = query.match(categoryIntent)?.[1];
  const term = compactThickness(query.slice(category?.length ?? 0).replace(/^[\s:,.!?-]+/, "").replace(/[?!.,]+$/, "").trim());
  const { phrase, tokens, required } = catalogSearchTerms(term);
  if (!tokens.length && !category && price.min === undefined && price.max === undefined && !stockOnly && !activeOnly) return [];
  if (term && !tokens.length) return [];

  return products.flatMap((product) => {
    const hasPrice = product.price != null && String(product.price).trim() !== "" && Number.isFinite(Number(product.price));
    if ((product.status != null && Number(product.status) !== 1)
      || (category && !categorySlugs[category].includes(categoryKey(product)))
      || ((price.min != null || price.max != null) && !hasPrice)
      || (price.min != null && !(Number(product.price) >= price.min))
      || (price.max != null && !(Number(product.price) <= price.max))
      || (stockOnly && !(Number(product.total_stock) > 0))) return [];
    const name = fold(product.product_name);
    const sku = fold(product.sku || "");
    const fields = [name, sku, fold(product.brand_name || ""), fold(product.category_name || "")].map(phraseText);
    const matches = (text) => fields.some((field) => containsPhrase(field, phraseText(text)));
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
    const value = normalize(message), phrase = phraseText(value), tokens = words(compactThickness(message));
    const identifiers = (product) => [product.product_name, product.slug, product.sku].map((text) => phraseText(normalize(text)));
    let matches = products.filter((product) => identifiers(product).some((name) => containsPhrase(phrase, name)));
    if (!matches.length && tokens.length) matches = products.filter((product) => {
      const fields = [...identifiers(product), phraseText(normalize(product.brand_name))];
      return tokens.every((token) => fields.some((field) => containsPhrase(field, phraseText(token))));
    });
    const refersToPrevious = /\b(?:cay|san pham) (?:nay|do|kia)\b|\b(?:hai|2) (?:cay|lua chon)\b|\bchung\b/.test(value);
    const implicitFollowUp = /^(?:gia bao nhieu|bao nhieu tien|thong so|con hang khong|xem chi tiet|so sanh)[.!?]*$/.test(value);
    if (!matches.length && (refersToPrevious || implicitFollowUp)) {
      matches = previousIds.map((id) => products.find((item) => item.product_id === id)).filter(Boolean);
    }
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
        if (value != null && String(value).trim() !== "" && Number.isFinite(Number(value)) && supported.has(field)) {
          facts.push({ field, label, value: Number(value), unit: field.endsWith("_g") ? "g" : field.endsWith("_mm") ? "mm" : null });
        }
      }
      return { product: item.product, facts, evidence_ids: verifiedSources.map((source) => Number(source.paddle_spec_source_id || source.source_id)) };
    });
  },
});

module.exports = { createCatalogService, parseBudget, productCard };
