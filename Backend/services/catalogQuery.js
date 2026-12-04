const { imageSql } = require("./productImage");
const { catalogSearchTerms, EXACT_SCORE, PHRASE_SCORE } = require("./catalogSearchTerms");

const sortColumns = new Map([
  ["relevance", "matched.relevance DESC, matched.created_at DESC"],
  ["newest", "matched.created_at DESC"],
  ["stock_first", "matched.in_stock DESC, matched.created_at DESC"],
  ["price_asc", "matched.price ASC"],
  ["price_desc", "matched.price DESC"],
]);
const slugPattern = /^[a-z0-9][a-z0-9_-]{0,99}$/i;
const pricePattern = /^\d{1,10}(?:\.\d{1,2})?$/;
const searchPattern = /^[\p{L}\p{N}\p{M}][\s\S]{0,119}$/u;
const priceBands = {
  under500: "p.price < 500000",
  "500to1m": "p.price BETWEEN 500000 AND 1000000",
  "1to2m": "p.price > 1000000 AND p.price <= 2000000",
  "2to3m": "p.price > 2000000 AND p.price <= 3000000",
  above3m: "p.price > 3000000",
};
const discountPercent = "ROUND((p.old_price - p.price) * 100 / NULLIF(p.old_price, 0))";
const discountBands = {
  under20: `${discountPercent} < 20`,
  "20to40": `${discountPercent} >= 20 AND ${discountPercent} < 40`,
  "40to60": `${discountPercent} >= 40 AND ${discountPercent} < 60`,
  above60: `${discountPercent} >= 60`,
};
const listFields = {
  category: { max: 20, validate: (slug) => slugPattern.test(slug) },
  brand: { max: 20, validate: (slug) => slugPattern.test(slug) },
  price_band: { max: 5, validate: (band) => Object.hasOwn(priceBands, band) },
  discount_band: { max: 4, validate: (band) => Object.hasOwn(discountBands, band) },
};
const fields = {
  page: (value) => /^[1-9]\d{0,9}$/.test(value) && Number(value) <= 2147483647,
  limit: (value) => /^[1-9]\d?$/.test(value) && Number(value) <= 48,
  search: (value) => searchPattern.test(value) && !/[\x00-\x1f\x7f]/.test(value),
  min_price: (value) => pricePattern.test(value),
  max_price: (value) => pricePattern.test(value),
  sale_only: (value) => value === "true" || value === "false",
  sort: (value) => sortColumns.has(value),
};

function parseCatalogQuery(query) {
  const values = Object.create(null);
  for (const [key, raw] of Object.entries(query)) {
    if (typeof raw !== "string") return { invalid: key };
    if (Object.hasOwn(listFields, key)) {
      const { max, validate } = listFields[key];
      const entries = raw.split(",");
      if (entries.length > max || !entries.every(validate)) return { invalid: key };
      values[key] = [...new Map(entries.map((entry) => [entry.toLowerCase(), entry])).values()];
      continue;
    }
    if (!Object.hasOwn(fields, key)) return { invalid: key };
    const value = key === "search" ? raw.trim().normalize("NFC") : raw;
    if (!fields[key](value)) return { invalid: key };
    values[key] = value;
  }
  if (values.min_price !== undefined && values.max_price !== undefined
      && Number(values.min_price) > Number(values.max_price)) return { invalid: "max_price" };
  return {
    filters: {
      ...values,
      page: Number(values.page ?? 1),
      limit: Number(values.limit ?? 12),
      sort: values.sort ?? (values.search ? "relevance" : "newest"),
    },
  };
}

const likePattern = (value) => `%${value.replace(/[!%_]/g, "!$&")}%`;
const searchColumns = ["p.product_name", "p.sku", "b.brand_name", "c.category_name"];
const like = (column) => `${column} LIKE ? ESCAPE '!'`;

function searchRules(search) {
  const { phrase, tokens, required } = catalogSearchTerms(search);
  const matches = (columns) => `(${columns.map(like).join(" OR ")})`;
  const exact = "(p.sku = ? OR p.product_name = ?)";
  const phraseMatch = matches(searchColumns);
  const tokenMatch = matches(searchColumns);
  const tokenScore = tokens.map(() => `CASE WHEN ${tokenMatch} THEN 1 ELSE 0 END`);
  return {
    predicate: `(${exact} OR ${phraseMatch} OR (${required.map(() => tokenMatch).join(" AND ")}))`,
    score: `CASE WHEN ${exact} THEN ${EXACT_SCORE} WHEN ${phraseMatch} THEN ${PHRASE_SCORE} ELSE 0 END + ${tokenScore.join(" + ")}`,
    scoreParams: [search, search, ...searchColumns.map(() => likePattern(phrase)),
      ...tokens.flatMap((token) => searchColumns.map(() => likePattern(token)))],
    filterParams: [search, search, ...searchColumns.map(() => likePattern(phrase)),
      ...required.flatMap((token) => searchColumns.map(() => likePattern(token)))],
  };
}

function buildCatalogQuery(filters) {
  const conditions = ["p.status = 1"];
  const params = [];
  const search = filters.search ? searchRules(filters.search) : null;
  if (search) {
    conditions.push(search.predicate);
    params.push(...search.filterParams);
  }
  for (const [key, column] of [["category", "c.slug"], ["brand", "b.slug"]]) {
    if (!filters[key]) continue;
    conditions.push(`${column} IN (${filters[key].map(() => "?").join(", ")})`);
    params.push(...filters[key]);
  }
  for (const [key, condition] of [
    ["min_price", "p.price >= CAST(? AS DECIMAL(12,2))"],
    ["max_price", "p.price <= CAST(? AS DECIMAL(12,2))"],
  ]) {
    if (filters[key] === undefined) continue;
    conditions.push(condition);
    params.push(filters[key]);
  }
  if (filters.sale_only === "true" || filters.discount_band) {
    conditions.push("p.old_price > 0 AND p.old_price > p.price");
  }
  for (const [key, predicates] of [["price_band", priceBands], ["discount_band", discountBands]]) {
    if (filters[key]) conditions.push(`(${filters[key].map((band) => `(${predicates[band]})`).join(" OR ")})`);
  }

  const ordering = `${sortColumns.get(filters.sort)}, matched.product_id DESC`;
  const availability = filters.sort === "stock_first"
    ? "EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.product_id AND pv.status = 1 AND pv.stock > 0) AS in_stock,"
    : "";
  const sql = `
    WITH filtered AS (
      SELECT p.product_id, p.price, p.created_at, ${availability} ${search?.score ?? "0"} AS relevance
      FROM products p
      LEFT JOIN categories c ON c.category_id = p.category_id
      LEFT JOIN brands b ON b.brand_id = p.brand_id
      WHERE ${conditions.join(" AND ")}
    ),
    page_ids AS (
      SELECT matched.*
      FROM filtered matched
      ORDER BY ${ordering}
      LIMIT ? OFFSET ?
    ),
    totals AS (SELECT COUNT(*) AS total_items FROM filtered)
    SELECT totals.total_items, p.product_id, p.category_id, p.brand_id,
      p.product_name, p.slug, p.sku, p.description, p.price, p.old_price, p.status,
      p.created_at,
      (SELECT COUNT(*) FROM product_variants pv WHERE pv.product_id = p.product_id) AS total_variant,
      COALESCE((SELECT SUM(pv.stock) FROM product_variants pv WHERE pv.product_id = p.product_id), 0) AS total_stock,
      ${imageSql("p.image_url", "b.slug")} AS image_url,
      c.category_name, c.slug AS category_slug, b.brand_name, b.slug AS brand_slug
    FROM totals
    LEFT JOIN page_ids matched ON TRUE
    LEFT JOIN products p ON p.product_id = matched.product_id
    LEFT JOIN categories c ON c.category_id = p.category_id
    LEFT JOIN brands b ON b.brand_id = p.brand_id
    ORDER BY ${ordering}
  `;
  return {
    sql,
    params: [...(search?.scoreParams ?? []), ...params, filters.limit, (filters.page - 1) * filters.limit],
  };
}

module.exports = { parseCatalogQuery, buildCatalogQuery };
