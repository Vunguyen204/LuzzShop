const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseCatalogQuery, buildCatalogQuery } = require("../services/catalogQuery");

test("catalog accepts single slugs and binds a deduplicated list for each filter group", () => {
  const { filters: single } = parseCatalogQuery({ category: "ao", brand: "Joola" });
  assert.deepEqual(buildCatalogQuery(single).params, ["ao", "Joola", 12, 0]);
  const { filters } = parseCatalogQuery({
    category: "ao,quan,AO", brand: "Joola,Kamito,joola", min_price: "100", page: "2",
  });
  const { sql, params } = buildCatalogQuery(filters);
  assert.match(sql, /c\.slug IN \(\?, \?\) AND b\.slug IN \(\?, \?\) AND p\.price >=/);
  assert.deepEqual(params, ["AO", "quan", "joola", "Kamito", "100", 12, 12]);
});

test("catalog rejects malformed, repeated or oversized lists", () => {
  for (const brand of ["Joola,", "Kamito, Joola", ["Kamito", "Joola"], Array(21).fill("a").join(",")]) {
    assert.deepEqual(parseCatalogQuery({ brand }), { invalid: "brand" });
  }
  assert.deepEqual(parseCatalogQuery({ price_band: "under500,invalid" }), { invalid: "price_band" });
  assert.deepEqual(parseCatalogQuery({ discount_band: "under20,invalid" }), { invalid: "discount_band" });
});

test("existing price and sale bands are ORed per group before pagination", () => {
  const { filters } = parseCatalogQuery({ price_band: "under500,above3m", discount_band: "under20,above60" });
  const { sql } = buildCatalogQuery(filters);
  assert.match(sql, /p\.old_price > 0 AND p\.old_price > p\.price AND \(\(p\.price < 500000\) OR \(p\.price > 3000000\)\) AND \(\(ROUND/);
  assert.ok(sql.indexOf(" >= 60") < sql.indexOf("LIMIT ? OFFSET ?"));
});
