const assert = require("node:assert/strict");
const { once } = require("node:events");
const { test } = require("node:test");

test("mounted API returns safe JSON for body-parser failures", async (t) => {
  const dbPath = require.resolve("../config/db");
  const unexpectedQuery = () => assert.fail("Invalid request bodies must not reach the database");
  const fakeDb = { query: unexpectedQuery, execute: unexpectedQuery };
  require.cache[dbPath] = { exports: { ...fakeDb, promise: () => fakeDb } };
  t.after(() => { delete require.cache[dbPath]; });

  const app = require("../server");
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const calls = [
    ["/api/orders/shipping-quote", "application/json", "{", 400, "Dữ liệu yêu cầu không hợp lệ."],
    ["/api/orders/shipping-quote", "application/json", JSON.stringify("x".repeat(110_000)), 413, "Dữ liệu yêu cầu vượt quá giới hạn."],
    ["/api/orders/shipping-quote", "application/json; charset=iso-8859-1", "{}", 415, "Dữ liệu yêu cầu không hợp lệ."],
    ["/api/auth/forgot-password", "application/json", "{", 400, "Dữ liệu yêu cầu đặt lại mật khẩu không hợp lệ."],
  ];
  for (const [route, contentType, body, status, message] of calls) {
    const response = await fetch(baseUrl + route, {
      method: "POST", headers: { "content-type": contentType }, body,
    });
    assert.equal(response.status, status);
    assert.match(response.headers.get("content-type"), /^application\/json\b/);
    assert.deepEqual(await response.json(), { message });
  }
});
