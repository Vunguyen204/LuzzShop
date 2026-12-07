const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const http = require("node:http");
const { test, before, after } = require("node:test");
const mysql = require("mysql2");

const port = Number(process.env.LUZZ_T2_DB_PORT);
const database = process.env.DB_NAME;
const password = process.env.LUZZ_T2_FIXTURE_PASSWORD;
assert.equal(process.env.DB_HOST, "127.0.0.1");
assert.match(database || "", /^luzzshop_t2_[a-z0-9_]+$/);
assert.ok(Number.isInteger(port) && port > 1024 && port < 65536 && port !== 3306);
assert.ok(password && process.env.JWT_SECRET && process.env.GROQ_ENABLED === "false");
assert.ok(process.env.AI_ADVISOR_PROVIDER === "none" && process.env.VNPAY_ENABLED === "false");

let db, server, origin, admin, customer, other, variant;
const events = "/api/paddle-finder/analytics/events";
const finder = "/api/paddle-finder/recommendations";
const answers = {
  skill_level: "INTERMEDIATE", play_style: "BALANCED", sport_background: "NONE",
  primary_priority: "REACH", weight_preference: "MEDIUM", budget_vnd: 10_000_000,
};
const tracking = () => ({ recommendation_id: randomUUID(), run_id: randomUUID() });
async function call(path, { method = "GET", token, body, headers, statuses = [200] } = {}) {
  const response = await fetch(origin + path, {
    method,
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(8_000),
  });
  assert.ok(statuses.includes(response.status), `${path} trả ${response.status}, kỳ vọng ${statuses.join("/")}`);
  assert.match(response.headers.get("content-type"), /^application\/json\b/);
  const raw = await response.text();
  assert.doesNotMatch(raw, /PRIVATE_T2_FIXTURE/);
  return { status: response.status, data: JSON.parse(raw) };
}
const post = (path, body, options) => call(path, { ...options, method: "POST", body });
const login = async (name) => (await post("/api/auth/login", {
  email: `${name}@example.invalid`, password,
})).data.token;

before(async () => {
  const createPool = mysql.createPool;
  mysql.createPool = (config) => {
    assert.equal(config.host, "127.0.0.1");
    assert.equal(config.database, database);
    return createPool({ ...config, port });
  };
  try { db = require("../config/db").promise(); }
  finally { mysql.createPool = createPool; }
  const [[identity]] = await db.query("SELECT DATABASE() AS name, @@port AS port");
  assert.deepEqual(identity, { name: database, port });
  const [[preflight]] = await db.query(`SELECT
    (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()) AS table_count,
    (SELECT COUNT(*) FROM recommendation_analytics_runs) AS run_count,
    (SELECT COUNT(*) FROM orders) AS order_count`);
  assert.deepEqual(preflight, { table_count: 31, run_count: 0, order_count: 0 });
  server = require("../server").listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
  [admin, customer, other] = await Promise.all(["admin", "customer", "other"].map(login));
  [[variant]] = await db.query(`SELECT v.variant_id, p.product_id, p.slug FROM products p
    JOIN paddle_reference_radar r USING(product_id) JOIN product_variants v USING(product_id)
    WHERE p.status=1 AND v.status=1 AND v.stock>=3 ORDER BY v.stock DESC LIMIT 1`);
  assert.ok(variant);
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (db) await db.end();
});

test("Guest COD, tìm vợt, Radar, fallback và quyền lịch sử trên snapshot COD", async () => {
  await call("/api/products/catalog?limit=1");
  await call("/api/admin/inventory", { token: customer, statuses: [403] });
  await call("/api/admin/inventory", { token: admin });
  const pdp = (await call("/api/products/slug/" + variant.slug)).data;
  assert.equal(Object.keys(pdp.reference_radar.scores).length, 5);
  const { data: result } = await post(finder, { answers, top_k: 5 }, { token: customer });
  assert.equal(result.algorithm.radar_used, false);
  assert.equal(result.results.length, 5);
  assert.ok(result.history_id);
  await call("/api/recommendation-history/" + result.history_id, { token: customer });
  await call("/api/recommendation-history/" + result.history_id, { token: other, statuses: [404] });
  const advisor = (await post("/api/paddle-finder/advisor", {
    answers, top_k: 5, question: "Mình cần thêm góc nhìn từ kết quả này",
    context_fingerprint: result.context_fingerprint,
  })).data;
  assert.equal(advisor.mode, "TEMPLATE_FALLBACK");
  const guest = {
    full_name: "Guest fixture", phone: "0900000000", address: "Địa chỉ giao hàng thử",
    shipping_scope: "VN", items: [{ product_id: variant.product_id, variant_id: variant.variant_id, quantity: 1 }],
  };
  const quote = (await post("/api/orders/shipping-quote", guest)).data;
  const order = (await post("/api/orders", { ...guest, quote_fingerprint: quote.quote_fingerprint }, {
    headers: { "X-Checkout-Token": randomUUID() },
  })).data;
  const [[row]] = await db.execute("SELECT user_id,payment_method FROM orders WHERE order_id=?", [order.order_id]);
  assert.deepEqual(row, { user_id: null, payment_method: "COD" });
});

test("Lỗi ghi lượt voucher hoàn tác đơn, tồn, movement và timeline, retry COD đúng một lần", async () => {
  const now = Date.now();
  const code = "TEST-T2";
  await post("/api/admin/vouchers", {
    code, discount_type: "fixed", discount_value: 1000, minimum_subtotal: 0,
    maximum_discount: null, starts_at: new Date(now - 60_000).toISOString(),
    ends_at: new Date(now + 300_000).toISOString(), is_active: true, total_limit: 1, per_customer_limit: 1,
  }, { token: admin, statuses: [201] });
  const input = {
    full_name: "Customer fixture", phone: "0900000000", address: "Địa chỉ giao hàng thử",
    shipping_scope: "VN", voucher_code: code,
    items: [{ product_id: variant.product_id, variant_id: variant.variant_id, quantity: 1 }],
  };
  const quote = (await post("/api/orders/shipping-quote", input, { token: customer })).data;
  const checkout = (statuses) => post("/api/orders", { ...input, quote_fingerprint: quote.quote_fingerprint }, {
    token: customer, headers, statuses,
  });
  const headers = { "X-Checkout-Token": randomUUID() };
  const state = async () => (await db.execute(`SELECT
    (SELECT stock FROM product_variants WHERE variant_id=?) AS stock,
    (SELECT COUNT(*) FROM orders) AS orders, (SELECT COUNT(*) FROM order_details) AS details,
    (SELECT COUNT(*) FROM inventory_movements) AS movements,
    (SELECT COUNT(*) FROM voucher_redemptions) AS redemptions,
    (SELECT COUNT(*) FROM order_status_history) AS history`, [variant.variant_id]))[0][0];
  const baseline = await state();
  await db.query("CREATE TRIGGER t2_reject_voucher BEFORE INSERT ON voucher_redemptions FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='PRIVATE_T2_FIXTURE'");
  try {
    await checkout([500]);
    assert.deepEqual(await state(), baseline);
  } finally {
    await db.query("DROP TRIGGER t2_reject_voucher");
  }
  const order = (await checkout([200])).data;
  const placed = await state();
  assert.deepEqual(placed, {
    orders: baseline.orders + 1, details: baseline.details + 1, stock: baseline.stock - 1,
    movements: baseline.movements + 1, redemptions: baseline.redemptions + 1,
    history: baseline.history + 1,
  });
  assert.equal((await checkout([200])).data.duplicate, true);
  assert.deepEqual(await state(), placed);
  await call(`/api/orders/${order.order_id}/cancel`, { method: "PATCH", token: customer });
  assert.deepEqual(await state(), { ...placed, stock: baseline.stock, movements: placed.movements + 1, history: placed.history + 1 });
  const rows = (await call("/api/admin/vouchers", { token: admin })).data.items;
  assert.equal(rows.find((item) => item.code === code).usage_count, 1);
});

test("Analytics giữ quota, chống ghi lặp và đối chiếu số liệu trực tiếp với MariaDB", async (t) => {
  const ids = tracking();
  const started = { ...ids, event_type: "RECOMMENDATION_STARTED" };
  const startRace = await Promise.all(Array.from({ length: 4 }, () => post(events, started, { statuses: [200, 201] })));
  assert.equal(startRace.filter((response) => response.status === 201).length, 1);
  await post(events, { ...started, recommendation_id: randomUUID() }, { statuses: [409] });
  await post(events, { event_type: "RECOMMENDATION_COMPLETED" }, { statuses: [400] });
  const runs = await Promise.all(Array.from({ length: 3 }, () => post(finder, { answers, top_k: 5, tracking: ids })));
  const products = runs[0].data.results;
  assert.equal(products.length, 5);
  assert.ok(runs.every((run) => run.data.results.map((product) => product.product_id).join() === products.map((product) => product.product_id).join()));
  const click = { event_type: "RECOMMENDATION_PRODUCT_CLICKED", click_event_id: randomUUID(),
    run_id: ids.run_id, product_id: products[0].product_id };
  const clickRace = await Promise.all(Array.from({ length: 4 }, () => post(events, click, { statuses: [200, 201] })));
  assert.equal(clickRace.filter((response) => response.status === 201).length, 1);
  await post(events, { ...click, click_event_id: randomUUID() });
  await post(events, { ...click, product_id: products[1].product_id }, { statuses: [409] });
  await post(events, { ...click, product_id: 2147483647 }, { statuses: [400] });
  const flood = await Promise.all(Array.from({ length: 20 }, () => post(events, {
    ...tracking(), event_type: "RECOMMENDATION_STARTED",
  }, { statuses: [201, 429] })));
  assert.equal(flood.filter((response) => response.status === 201).length, 15);
  const startFrom = (localAddress) => new Promise((resolve, reject) => {
    const payload = JSON.stringify({ ...tracking(), event_type: "RECOMMENDATION_STARTED" });
    const req = http.request(origin + events, {
      method: "POST", localAddress,
      headers: { "content-type": "application/json", "content-length": Buffer.byteLength(payload) },
      signal: AbortSignal.timeout(4_000),
    }, (response) => {
      response.resume();
      response.once("end", () => resolve(response.statusCode));
    });
    req.once("error", reject);
    req.end(payload);
  });
  const fromOtherAddresses = await Promise.all(["127.0.0.2", "127.0.0.3"].map(startFrom));
  assert.deepEqual(fromOtherAddresses, [201, 201]);

  const url = "/api/admin/recommendation-analytics?source=FINDER";
  await call(url, { statuses: [401] });
  await call(url, { token: customer, statuses: [403] });
  const report = (await call(url, { token: admin })).data;
  const [[counts]] = await db.query(`SELECT COUNT(*) AS started, SUM(status='COMPLETED') AS completed,
    SUM(status='EMPTY') AS empty, SUM(status IN ('COMPLETED','EMPTY')) AS finished,
    (SELECT COUNT(DISTINCT run_id) FROM recommendation_analytics_clicks) AS clicked_runs
    FROM recommendation_analytics_runs WHERE source='FINDER'`);
  assert.equal(counts.started, 18);
  assert.deepEqual(report.totals, Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, Number(value)])));
  assert.equal(report.rates.completion_rate, Number((Number(counts.finished) / counts.started).toFixed(4)));
  assert.equal(report.rates.click_through_rate, 1);
  const [[detail]] = await db.query(`SELECT
    (SELECT COUNT(*) FROM recommendation_analytics_results) AS results,
    (SELECT COUNT(*) FROM recommendation_analytics_clicks) AS clicks`);
  assert.deepEqual(detail, { results: 5, clicks: 1 });

  const interrupted = tracking();
  await db.query("CREATE TRIGGER t2_reject_result BEFORE INSERT ON recommendation_analytics_results FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='PRIVATE_T2_FIXTURE'");
  try {
    const retry = (await post(finder, { answers, top_k: 5, tracking: interrupted })).data;
    assert.equal(retry.results.length, 5);
    const [[run]] = await db.execute("SELECT status,(SELECT COUNT(*) FROM recommendation_analytics_results WHERE run_id=?) AS children FROM recommendation_analytics_runs WHERE run_id=?", [interrupted.run_id, interrupted.run_id]);
    assert.deepEqual(run, { status: "STARTED", children: 0 });
  } finally {
    await db.query("DROP TRIGGER t2_reject_result");
  }
  t.diagnostic(`Analytics: ${counts.started} lượt bắt đầu, ${counts.completed} hoàn tất, ${detail.results} kết quả, ${detail.clicks} click trước ca rollback.`);
});
