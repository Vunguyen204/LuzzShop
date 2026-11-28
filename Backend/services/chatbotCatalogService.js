const catalogRepository = require("../repositories/chatbotCatalogRepository");
const finderRepository = require("../repositories/paddleFinderRepository");
const { FIELD_LABELS } = require("./paddleAdvisorClaimCatalog");
const { normalize } = require("./paddleAdvisorIntentRouter");

const STOP_WORDS = new Set("tim cho toi minh muon xem san pham vot cay gia con hang het ton kho thong tin chi tiet so sanh voi va cua duoi tren trieu nghin ngan sach pickleball".split(" "));
const words = (value) => normalize(value).replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((word) => word.length > 1 && !STOP_WORDS.has(word));
const productCard = (product) => ({
  product_id: product.product_id, name: product.product_name, slug: product.slug,
  path: `/products/${encodeURIComponent(product.slug)}`, image_url: product.image_url || null,
  price: Number(product.price), total_stock: Number(product.total_stock), data_as_of: new Date().toISOString(),
});
const parseBudget = (message) => {
  const value = normalize(message).replace(/,/g, ".");
  const match = value.match(/(\d+(?:\.\d+)?)\s*(trieu|tr|k|nghin|ngan|vnd|d)?/);
  if (!match) return null;
  const base = Number(match[1]); if (!Number.isFinite(base)) return null;
  const multiplier = /trieu|tr/.test(match[2] || "") ? 1_000_000 : /k|nghin|ngan/.test(match[2] || "") ? 1_000 : 1;
  const amount = Math.round(base * multiplier); return amount >= 1_000 ? amount : null;
};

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
  search(message, products) {
    const value = normalize(message), tokens = words(message), budget = parseBudget(message), stockOnly = /con hang/.test(value);
    return products.filter((product) => {
      const haystack = normalize(`${product.product_name} ${product.brand_name || ""} ${product.category_name || ""}`);
      return (!tokens.length || tokens.some((token) => haystack.includes(token))) && (!budget || product.price <= budget) && (!stockOnly || product.total_stock > 0);
    }).slice(0, 5);
  },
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
