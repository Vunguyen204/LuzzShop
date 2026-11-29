const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const mysql = require("../../Backend/node_modules/mysql2/promise");
const jwt = require("../../Backend/node_modules/jsonwebtoken");
const clone = process.argv[2];
if (!/^luzzshop_5e_uat_\d+_\d+$/.test(clone || "")) throw new Error("Clone required");

require("../../Backend/node_modules/dotenv").config({ path: path.join(__dirname, "../../Backend/.env"), quiet: true });
Object.assign(process.env, {
  DB_NAME: clone, JWT_SECRET: randomUUID(), CHATBOT_ENABLED: "true",
  CHATBOT_OLLAMA_ENABLED: "false", AI_ADVISOR_ENABLED: "true",
  AI_ADVISOR_PROVIDER: "none", AI_ADVISOR_OLLAMA_ENABLED: "false",
});
const migration = (direction) => fs.readFileSync(path.join(__dirname, `../migrations/006_create_recommendation_history.${direction}.sql`), "utf8");
const check = (label) => console.log("PASS " + label);

async function run() {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: clone, multipleStatements: true,
  });
  let server;
  try {
    const [[identity]] = await db.query("SELECT DATABASE() db, VERSION() version");
    assert.equal(identity.db, clone);
    assert.match(identity.version, /^11\.5\.2-MariaDB/);
    const count = async () => Number((await db.query("SELECT COUNT(*) n FROM recommendation_history"))[0][0].n);
    const [users] = await db.query("SELECT user_id FROM users WHERE role_id=2 ORDER BY user_id LIMIT 2");
    assert.equal(users.length, 2);
    await db.query(migration("up"));
    assert.equal(await count(), 0);
    check("clone identity and UP");
    server = require("../../Backend/server").listen(0, "127.0.0.1");
    await once(server, "listening");
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const token = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "5m" });
    const [owner, other] = users.map(({ user_id }) => token(user_id));
    const request = async (method, route, auth, body, headers) => {
      const res = await fetch(base + route, {
        method, headers: { ...(auth && { authorization: "Bearer " + auth }), "content-type": "application/json", ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: res.status, data: res.status === 204 ? null : await res.json() };
    };
    const history = "/recommendation-history";
    const finder = "/paddle-finder/recommendations";
    const answers = { skill_level: "BEGINNER", play_style: "CONTROL", sport_background: "BADMINTON", primary_priority: "FORGIVENESS", weight_preference: "LIGHTER", budget_vnd: 8_000_000 };
    assert.equal((await request("GET", history)).status, 401);
    const guest = await request("POST", finder, null, { answers });
    assert.equal(guest.status, 200);
    assert.equal(await count(), 0);
    const headers = { "idempotency-key": randomUUID() };
    const first = await request("POST", finder, owner, { answers }, headers);
    assert.equal(first.status, 200);
    assert.ok(first.data.history_id);
    assert.ok(first.data.results.length);
    assert.deepEqual(first.data.results, guest.data.results);
    const id = first.data.history_id;
    const retry = await request("POST", finder, owner, { answers }, headers);
    assert.equal(retry.data.history_id, id);
    assert.equal(await count(), 1);
    check("guest, authenticated Finder and retry");
    const item = history + "/" + id;
    for (const [method, suffix, body] of [["GET", "", undefined], ["PUT", "/saved", { saved: true }], ["DELETE", "", undefined], ["POST", "/rerun", {}]]) {
      assert.equal((await request(method, item + suffix, other, body, headers)).status, 404);
    }
    assert.equal((await request("GET", history + "?limit=51", owner)).status, 400);
    assert.equal((await request("GET", history, other)).data.items.length, 0);
    assert.ok((await request("PUT", item + "/saved", owner, { saved: true })).data.saved);
    assert.equal((await request("GET", history + "?saved=true", owner)).data.items.length, 1);
    assert.equal((await request("PUT", item + "/saved", owner, { saved: false })).data.saved, false);
    check("ownership, pagination and save lifecycle");
    const before = (await request("GET", item, owner)).data.snapshot;
    assert.equal(before.results[0].suitability.score, first.data.results[0].suitability.score);
    const productId = before.results[0].product_id;
    await db.execute("UPDATE products SET product_name=CONCAT('UAT ', product_name), price=price+1000 WHERE product_id=?", [productId]);
    await db.execute("UPDATE product_variants SET stock=stock+1 WHERE product_id=? AND status=1", [productId]);
    const updated = (await request("GET", item, owner)).data;
    assert.deepEqual(updated.snapshot, before);
    const current = updated.current_products.find((product) => product.product_id === productId);
    assert.equal(current.price, before.results[0].price_at_recommendation + 1000);
    assert.ok(current.total_stock > before.results[0].stock_at_recommendation);
    const rerun = await request("POST", item + "/rerun", owner, {}, headers);
    assert.equal(rerun.status, 200);
    assert.ok(rerun.data.history_id && rerun.data.history_id !== id);
    assert.match(rerun.data.results[0].product_name, /^UAT /);
    assert.equal((await request("POST", item + "/rerun", owner, {}, headers)).data.history_id, rerun.data.history_id);
    await db.execute("UPDATE products SET status=0 WHERE product_id=?", [productId]);
    assert.equal((await request("GET", item, owner)).data.current_products.find((product) => product.product_id === productId).active, false);
    const empty = await request("POST", finder, owner, { answers: { ...answers, budget_vnd: 1 } });
    assert.equal(empty.status, 200);
    assert.ok(empty.data.history_id && empty.data.empty_result);
    assert.equal((await request("DELETE", item, owner)).status, 204);
    assert.equal((await request("GET", item, owner)).status, 404);
    assert.equal(await count(), 2);
    check("immutable snapshot, replay, empty and deletion");
    const chat = async (auth, explain = false) => {
      const start = await request("POST", "/chatbot/messages", auth, { message: "Tư vấn vợt cho người mới, thiên kiểm soát", client_message_id: randomUUID() });
      assert.equal(start.status, 200);
      const body = { session_id: start.data.session.id, message: "Tôi từng chơi cầu lông, ưu tiên dễ đánh, thích vợt nhẹ, ngân sách 8 triệu", client_message_id: randomUUID() };
      const chatHeaders = { "x-chat-session-owner": start.data.session.owner_token };
      const turn = await request("POST", "/chatbot/messages", auth, body, chatHeaders);
      assert.equal(turn.status, 200);
      assert.ok(turn.data.analytics?.run_id);
      const retry = await request("POST", "/chatbot/messages", auth, body, chatHeaders);
      assert.equal(retry.status, 200);
      assert.equal(retry.data.history_id, turn.data.history_id);
      if (explain) {
        assert.ok(turn.data.history_id);
        assert.equal((await request("POST", "/chatbot/messages", other, body, chatHeaders)).data.history_id, undefined);
        assert.equal((await request("GET", history + "/" + turn.data.history_id, other)).status, 404);
        const beforeExplanation = await count();
        const explanation = await request("POST", "/chatbot/messages", auth, {
          session_id: body.session_id, message: "Giải thích kết quả Finder", client_message_id: randomUUID(),
          page_context: { type: "PADDLE_FINDER_RESULT", answers, context_fingerprint: turn.data.recommendation.context_fingerprint },
        }, chatHeaders);
        assert.equal(explanation.status, 200);
        assert.equal(await count(), beforeExplanation);
        check("Advisor recompute does not persist history");
      }
    };
    await chat(null);
    assert.equal(await count(), 2);
    await chat(owner, true);
    assert.equal(await count(), 3);
    assert.equal((await request("GET", history, owner)).data.items.filter((row) => row.source === "CHATBOT").length, 1);
    check("guest and authenticated Chatbot with duplicate turn");
    await db.query(migration("down"));
    assert.equal((await db.query("SHOW TABLES LIKE 'recommendation_history'"))[0].length, 0);
    assert.equal((await request("POST", finder, owner, { answers })).status, 200);
    await chat(owner);
    check("DOWN and fail-open persistence");
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (server) await require("../../Backend/config/db").promise().end();
    await db.end();
  }
}

run().catch((error) => {
  console.error(error.code || error.name, error.stack?.split("\n").find((line) => line.includes("phase-6b1")));
  process.exitCode = 1;
});
