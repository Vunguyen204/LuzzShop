const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { test } = require("node:test");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

test("Các API đã mount giữ hợp đồng JSON khi phụ thuộc gặp lỗi", async (t) => {
  const privateMarker = "PRIVATE_T2_FIXTURE";
  const failure = Object.assign(new Error(privateMarker), {
    code: "ECONNRESET", sql: privateMarker, host: privateMarker, password: privateMarker,
  });
  const secret = randomUUID();
  t.mock.method(console, "error", (...args) => {
    assert.doesNotMatch(JSON.stringify(args), new RegExp(privateMarker));
  });
  process.env.JWT_SECRET = secret;
  process.env.GROQ_ENABLED = "false";
  process.env.CHATBOT_ENABLED = "true";
  const dbPath = require.resolve("../config/db");
  let scenario;
  let writes = 0;
  let logins = 0;
  const authRow = (id) => ({ user_id: id, role_id: id === 1 ? 1 : 2, session_version: 0, is_locked: 0 });
  const fakeDb = {
    promise: () => fakeDb,
    getConnection: async () => { throw failure; },
    async execute(sql, params) {
      if (sql.startsWith("SELECT 1 FROM users") && scenario === "trùng") return [[{ existing: 1 }]];
      if (sql.startsWith("SELECT 1 FROM users") && scenario !== "lookup") return [[]];
      if (sql.startsWith("INSERT INTO users")) {
        if (scenario === "insert") throw failure;
        assert.equal(params[3], 2);
        assert.ok(await bcrypt.compare("mat-khau-kiem-thu", params[2]));
        writes += 1;
        return [{ affectedRows: 1 }];
      }
      if (sql.includes("password, session_version") && scenario === "login") {
        logins += 1;
        return [[{ ...authRow(2), password: "fixture-hash" }]];
      }
      throw failure;
    },
    query(sql, params, callback) {
      const done = callback || (typeof params === "function" ? params : null);
      if (!done) return Promise.reject(failure);
      if (sql.includes("session_version") && sql.includes("FROM users")) {
        if (scenario === "unhandled") throw Object.assign(new Error(privateMarker), { statusCode: 503 });
        return done(null, [authRow(params[0])]);
      }
      if (scenario === "radar") {
        if (sql.includes("FROM product_variants pv")) return done(null, []);
        return done(null, [{ product_id: 7, category_slug: "vot-pickleball" }]);
      }
      return done(failure);
    },
  };
  require.cache[dbPath] = { exports: fakeDb };
  t.after(() => { delete require.cache[dbPath]; });
  const app = require("../server");
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  const call = (path, method = "GET", data, id, extra) => fetch(
    `http://127.0.0.1:${server.address().port}/api${path}`,
    {
      method,
      headers: {
        "content-type": "application/json",
        ...(id && { authorization: "Bearer " + jwt.sign({ id, session_version: 0 }, secret) }),
        ...extra,
      },
      body: data === undefined ? undefined : JSON.stringify(data),
      signal: AbortSignal.timeout(4_000),
    },
  );
  const verify = async (response, status, label) => {
    assert.equal(response.status, status, label);
    assert.match(response.headers.get("content-type"), /^application\/json\b/, label);
    const content = await response.text();
    assert.doesNotMatch(content, /PRIVATE_T2_FIXTURE|ECONNRESET|sqlMessage|Error:|JWT_SECRET|fixture-hash/, label);
    return JSON.parse(content);
  };

  const registration = { full_name: "Người kiểm thử", email: "fixture@example.invalid", password: "mat-khau-kiem-thu" };
  await verify(await call("/auth/register", "POST", {}), 400, "thiếu dữ liệu");
  for (const stage of ["lookup", "insert", "bcrypt", "trùng", "thành công"]) {
    scenario = stage;
    const password = stage === "bcrypt" ? { value: privateMarker } : registration.password;
    const status = stage === "trùng" ? 400 : stage === "thành công" ? 200 : 500;
    const body = await verify(await call("/auth/register", "POST", { ...registration, password }), status, stage);
    if (status === 500) assert.deepEqual(body, { message: "Không thể đăng ký tài khoản lúc này." });
    assert.equal(writes, stage === "thành công" ? 1 : 0);
  }
  scenario = "login";
  const compare = t.mock.method(bcrypt, "compare", async () => { throw failure; });
  await verify(await call("/auth/login", "POST", registration), 500, "bcrypt báo lỗi bất đồng bộ");
  compare.mock.restore();
  assert.equal(logins, 1);
  scenario = "unhandled";
  await verify(await call("/admin/inventory", "GET", undefined, 1), 503, "lỗi thoát middleware xác thực");

  scenario = "DB lỗi";
  const order = {
    full_name: "Người kiểm thử", phone: "0900000000", address: "Địa chỉ kiểm thử",
    shipping_scope: "VN", items: [{ product_id: 7, variant_id: 9, quantity: 1 }],
  };
  const answers = {
    skill_level: "INTERMEDIATE", play_style: "BALANCED", sport_background: "NONE",
    primary_priority: "REACH", weight_preference: "MEDIUM", budget_vnd: 5_000_000,
  };
  const cases = [
    ["/orders/shipping-quote", "POST", order, undefined, 500],
    ["/orders", "POST", { ...order, quote_fingerprint: "a".repeat(64) }, undefined, 500],
    ["/orders/1/cancel", "PATCH", undefined, 2, 500],
    ["/admin/inventory", "GET", undefined, 1, 500],
    ["/admin/inventory/9/adjustments", "POST", { quantity_delta: 1, reason: "Kiểm thử" }, 1, 500],
    ["/admin/vouchers", "GET", undefined, 1, 500],
    ["/admin/shipping-policy", "GET", undefined, 1, 500],
    ["/dashboard", "GET", undefined, 1, 500],
    ["/dashboard/revenue?from=2026-12-01&to=2026-12-07", "GET", undefined, 1, 500],
    ["/dashboard/revenue.csv?from=2026-12-01&to=2026-12-07", "GET", undefined, 1, 500],
    ["/me/addresses", "GET", undefined, 2, 500],
    ["/recommendation-history", "GET", undefined, 2, 500],
    ["/admin/paddle-specs", "GET", undefined, 1, 500],
    ["/paddle-finder/recommendations", "POST", { answers }, undefined, 500],
    ["/paddle-finder/advisor", "POST", { answers, top_k: 3, question: "Đối chiếu", context_fingerprint: `advisor-context-v1:${"a".repeat(64)}` }, undefined, 503],
    ["/admin/recommendation-analytics", "GET", undefined, 1, 500],
    ["/chatbot/messages", "POST", { message: "Tìm vợt" }, undefined, 500],
  ];
  for (const [path, method, data, id, status] of cases) {
    await verify(await call(path, method, data, id, {
      "X-Checkout-Token": randomUUID(), "X-Inventory-Adjustment-Key": randomUUID(),
    }), status, path);
  }
  await verify(await call("/admin/inventory"), 401, "khách vãng lai");
  await verify(await call("/admin/inventory", "GET", undefined, 2), 403, "Customer");
  for (let count = 1; count < 30; count += 1) {
    await verify(await call("/recommendation-history", "GET", undefined, 2), 500, "lượt trong hạn mức");
  }
  const limited = await verify(await call("/recommendation-history", "GET", undefined, 2), 429, "hạn mức lịch sử");
  assert.equal(limited.code, "RATE_LIMITED");
  scenario = "radar";
  const pdp = await verify(await call("/products/slug/fixture"), 200, "PDP suy giảm an toàn");
  assert.equal(pdp.reference_radar, null);
  assert.equal(writes, 1);
});
