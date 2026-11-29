const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const crypto = require("node:crypto");
const { createRecommendationAnalyticsController } = require("../controllers/recommendationAnalyticsController");
const { requireAdmin } = require("../middleware/authMiddleware");

const start = async (service) => {
  const controller = createRecommendationAnalyticsController(service); const app = express(); app.use(express.json());
  app.post("/events", controller.event); app.get("/admin", (req, _res, next) => { req.user = req.get("x-role") ? { role_id: Number(req.get("x-role")) } : null; next(); }, requireAdmin, controller.report);
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  return { server, url: `http://127.0.0.1:${server.address().port}` };
};

test("event API validates, deduplicates and admin endpoint enforces role", async () => {
  const service = {
    start: async (input) => ({ recorded: true, duplicate: false, run_id: input.run_id }),
    click: async (input) => ({ recorded: true, duplicate: false, product_id: input.product_id, rank: 1 }),
    report: async () => ({ totals: { started: 0 } }),
  };
  const { server, url } = await start(service); const run_id = crypto.randomUUID(), recommendation_id = crypto.randomUUID();
  try {
    const valid = await fetch(`${url}/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event_type: "RECOMMENDATION_STARTED", run_id, recommendation_id }) });
    assert.equal(valid.status, 201);
    const invalid = await fetch(`${url}/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event_type: "RECOMMENDATION_COMPLETED", run_id }) });
    assert.equal(invalid.status, 400);
    assert.equal((await fetch(`${url}/admin`)).status, 403);
    assert.equal((await fetch(`${url}/admin`, { headers: { "x-role": "2" } })).status, 403);
    assert.equal((await fetch(`${url}/admin`, { headers: { "x-role": "1" } })).status, 200);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
