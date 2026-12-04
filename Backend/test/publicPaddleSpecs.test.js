const test = require("node:test");
const assert = require("node:assert/strict");
const { loadPublicPaddleSpecs } = require("../services/publicPaddleSpecs");

const product = { product_id: 42, category_slug: "vot-pickleball", price: 0, total_stock: 0 };
const verified = {
  verification_status: "VERIFIED", core_thickness_mm: "16.00", average_weight_g: null,
  paddle_spec_source_id: 1, source_status: "VERIFIED", supported_fields: '["core_thickness_mm"]',
  score_rationale: { internal: true }, creator_note: "internal",
};

test("public detail publishes only non-null allowed facts even when the product is not Finder-ready", async () => {
  const executor = { execute(sql, params) {
    assert.deepEqual(params, [42]);
    assert.match(sql, /p\.status = 1/);
    assert.match(sql, /ps\.verification_status = 'VERIFIED'/);
    assert.doesNotMatch(sql, /ps\.\*|score_rationale|users/);
    return [[verified]];
  } };
  assert.deepEqual(await loadPublicPaddleSpecs(executor, product), { core_thickness_mm: "16.00" });
});

test("public detail fails closed for missing, draft or incomplete technical evidence", async () => {
  const pending = { ...verified, paddle_spec_source_id: 2, source_status: "PENDING" };
  for (const rows of [
    [],
    [{ ...verified, verification_status: "DRAFT" }],
    [{ ...verified, supported_fields: '["average_weight_g"]' }],
    [{ ...verified, supported_fields: "malformed" }],
    [verified, pending],
    [{ ...verified, paddle_spec_source_id: null }],
  ]) {
    const executor = { execute: async () => [rows] };
    assert.equal(await loadPublicPaddleSpecs(executor, product), null);
  }
});

test("non-paddle products do not query technical records", async () => {
  const executor = { execute: () => assert.fail("unexpected technical query") };
  assert.equal(await loadPublicPaddleSpecs(executor, { ...product, category_slug: "giay-pickleball" }), null);
});
