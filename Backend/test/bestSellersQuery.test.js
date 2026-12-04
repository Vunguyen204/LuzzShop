const test = require("node:test");
const assert = require("node:assert/strict");
const { buildBestSellersQuery } = require("../services/bestSellersQuery");
const { parseCatalogQuery, buildCatalogQuery } = require("../services/catalogQuery");

test("best sellers validates and binds one category slug", () => {
  for (const query of [{ category: ["a"] }, { category: "a,b" }, { category: "a' OR 1=1" }, { limit: "9" }]) {
    assert.equal(buildBestSellersQuery(query), null);
  }
  assert.deepEqual(buildBestSellersQuery({ category: "gear" }).params, ["gear", "gear"]);
  assert.deepEqual(buildBestSellersQuery({}).params, [null, null]);
});

test("sale shelf applies inventory priority ahead of pagination", () => {
  const { filters } = parseCatalogQuery({ sale_only: "true", sort: "stock_first", limit: "8" });
  const { sql, params } = buildCatalogQuery(filters);
  assert.match(sql, /p\.old_price > 0 AND p\.old_price > p\.price/);
  assert.match(sql, /ORDER BY matched\.in_stock DESC, matched\.created_at DESC, matched\.product_id DESC\s+LIMIT/);
  assert.deepEqual(params, [8, 0]);
});

test("MySQL ranks completed quantities and falls back within the selected category", {
  skip: process.env.RUN_BEST_SELLERS_SQL_FIXTURE !== "1",
}, async () => {
  const mysql = require("mysql2/promise");
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  // CTEs shadow real tables for the lifetime of this read-only statement.
  const fixture = `
    categories AS (
      SELECT 1 category_id, NULL parent_id, 'gear' slug, 1 status
      UNION ALL SELECT 2, 1, 'child', 1
      UNION ALL SELECT 3, 2, 'grandchild', 1
      UNION ALL SELECT 4, NULL, 'shoes', 1
    ), ids AS (SELECT 1 id UNION ALL SELECT id + 1 FROM ids WHERE id < 16),
    products AS (
      SELECT id product_id, CASE WHEN id <= 2 THEN 3 WHEN id <= 4 THEN 2 ELSE 4 END category_id,
        id created_at, id <> 3 status, 1 brand_id, 'Item' product_name,
        'item' slug, 'sku' sku, 10 price, NULL old_price, NULL image_url FROM ids
    ), brands AS (SELECT 1 brand_id, 'brand' slug, 'Fixture Brand' brand_name),
    product_variants AS (
      SELECT id product_id, 1 status, id <> 4 stock FROM ids
      UNION ALL SELECT 1, 1, 1 UNION ALL SELECT 4, 0, 9
    ), orders AS (
      SELECT 1 order_id, 'Completed' status UNION ALL SELECT 2, 'Completed'
      UNION ALL SELECT 3, 'Pending' UNION ALL SELECT 4, 'Shipping' UNION ALL SELECT 5, 'Cancelled'
    ), order_details AS (
      SELECT 1 product_id, 1 order_id, 2 quantity UNION ALL SELECT 1, 2, 1
      UNION ALL SELECT 2, 1, 4 UNION ALL SELECT 3, 1, 50 UNION ALL SELECT 4, 1, 50
      UNION ALL SELECT 1, 3, 50 UNION ALL SELECT 1, 4, 50 UNION ALL SELECT 1, 5, 50
    ),`;
  const run = async (query, ctes = fixture) => {
    const { sql, params } = buildBestSellersQuery(query);
    const [rows] = await connection.execute(sql.replace("WITH RECURSIVE", `WITH RECURSIVE ${ctes}`), params);
    return rows;
  };
  try {
    const ranked = await run({ category: "gear" });
    assert.deepEqual(ranked.map((row) => row.product_id), [2, 1]);
    assert.ok(ranked.every((row) => !row.is_fallback));
    assert.ok(ranked.every((row) => row.brand_name === "Fixture Brand"));
    assert.equal(ranked[1].total_variant, 2);
    assert.deepEqual((await run({})).map((row) => row.product_id), [2, 1]);
    const fallback = await run({ category: "shoes" });
    assert.deepEqual(fallback.map((row) => row.product_id), [16, 15, 14, 13, 12, 11, 10, 9]);
    assert.ok(fallback.every((row) => row.is_fallback));
    assert.ok(fallback.every((row) => row.brand_name === "Fixture Brand"));
    assert.deepEqual(await run({ category: "unknown" }), []);
    const noneCompleted = await run({}, fixture.replaceAll("'Completed'", "'Confirmed'"));
    assert.ok(noneCompleted.every((row) => row.is_fallback));
    const tied = await run({}, fixture.replace("SELECT 2, 1, 4", "SELECT 2, 1, 3").replace("id created_at", "1 created_at"));
    assert.deepEqual(tied.map((row) => row.product_id), [2, 1]);
  } finally {
    await connection.end();
  }
});
