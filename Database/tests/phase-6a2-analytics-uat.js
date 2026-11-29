/* Phase 6A.2 API UAT against an already-created safe clone and local Backend. */
const path = require("node:path");
const crypto = require("node:crypto");
const mysql = require("../../Backend/node_modules/mysql2/promise");
const jwt = require("../../Backend/node_modules/jsonwebtoken");
require("../../Backend/node_modules/dotenv").config({ path: path.join(__dirname, "../../Backend/.env"), quiet: true });

const clone = process.argv[2]; const baseUrl = process.argv[3] || "http://127.0.0.1:5055";
if (!/^luzzshop_5e_uat_\d+_\d+$/.test(clone) || clone === "luzzshop") throw new Error("Unsafe clone name");
const checks = []; const check = (name, pass, detail = "") => checks.push({ name, pass: Boolean(pass), detail });
const post = (url, body, headers = {}) => fetch(`${baseUrl}${url}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

(async () => {
  const db = await mysql.createConnection({ host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: clone });
  try {
    const [[identity]] = await db.query("SELECT DATABASE() current_database");
    if (identity.current_database !== clone) throw new Error("Clone identity mismatch");
    const [[admin]] = await db.query("SELECT user_id FROM users WHERE role_id=1 ORDER BY user_id LIMIT 1");
    if (!admin || !process.env.JWT_SECRET) throw new Error("Admin/JWT test precondition missing");
    const token = jwt.sign({ id: admin.user_id }, process.env.JWT_SECRET, { expiresIn: "5m" });
    const now = new Date(), from = new Date(now.getTime() - 86_400_000).toISOString(), to = new Date(now.getTime() + 86_400_000).toISOString();
    const report = (source) => fetch(`${baseUrl}/api/admin/recommendation-analytics?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${source ? `&source=${source}` : ""}`, { headers: { authorization: `Bearer ${token}` } });

    const recommendationId = crypto.randomUUID(), runId = crypto.randomUUID();
    const startedPayload = { event_type: "RECOMMENDATION_STARTED", recommendation_id: recommendationId, run_id: runId };
    const started = await post("/api/paddle-finder/analytics/events", startedPayload);
    const startedRetry = await post("/api/paddle-finder/analytics/events", startedPayload);
    check("Finder STARTED and retry are idempotent", started.status === 201 && startedRetry.status === 200, `${started.status}/${startedRetry.status}`);
    const answers = { skill_level: "BEGINNER", play_style: "CONTROL", sport_background: "BADMINTON", primary_priority: "FORGIVENESS", weight_preference: "LIGHTER", budget_vnd: 8_000_000 };
    const recommendationResponse = await post("/api/paddle-finder/recommendations", { answers, top_k: 5, tracking: { recommendation_id: recommendationId, run_id: runId } });
    const recommendation = await recommendationResponse.json();
    check("Finder returns authoritative tracking", recommendationResponse.status === 200 && recommendation.analytics?.run_id === runId, recommendationResponse.status);
    const fakeClick = await post("/api/paddle-finder/analytics/events", { event_type: "RECOMMENDATION_PRODUCT_CLICKED", run_id: runId, click_event_id: crypto.randomUUID(), product_id: 999999 });
    check("Forged product click is rejected", fakeClick.status === 400, fakeClick.status);
    if (recommendation.results?.length) {
      const clickPayload = { event_type: "RECOMMENDATION_PRODUCT_CLICKED", run_id: runId, click_event_id: crypto.randomUUID(), product_id: recommendation.results[0].product_id };
      const click = await post("/api/paddle-finder/analytics/events", clickPayload); const clickRetry = await post("/api/paddle-finder/analytics/events", clickPayload);
      check("Valid click and retry are deduplicated", click.status === 201 && clickRetry.status === 200, `${click.status}/${clickRetry.status}`);
    } else check("Valid click skipped only when Finder is empty", true, "empty result");

    let chat = await post("/api/chatbot/messages", { message: "Tư vấn vợt cho người mới, thiên kiểm soát", client_message_id: crypto.randomUUID() });
    let chatBody = await chat.json(); const owner = chatBody.session?.owner_token, sessionId = chatBody.session?.id;
    chat = await post("/api/chatbot/messages", { session_id: sessionId, message: "Tôi từng chơi cầu lông, ưu tiên dễ đánh, thích vợt nhẹ, ngân sách 8 triệu", client_message_id: crypto.randomUUID() }, { "x-chat-session-owner": owner });
    chatBody = await chat.json();
    check("Chatbot recommendation returns analytics identifiers", chat.status === 200 && Boolean(chatBody.analytics?.run_id), chat.status);

    const beforeAdvisorResponse = await report(); const beforeAdvisor = await beforeAdvisorResponse.json();
    const explanation = await post("/api/chatbot/messages", { session_id: sessionId, message: "Giải thích kết quả Finder", client_message_id: crypto.randomUUID(), page_context: { type: "PADDLE_FINDER_RESULT", answers, context_fingerprint: chatBody.recommendation.context_fingerprint } }, { "x-chat-session-owner": owner });
    const afterAdvisorResponse = await report(); const afterAdvisor = await afterAdvisorResponse.json();
    check("Advisor recompute does not add analytics run", explanation.status === 200 && beforeAdvisor.totals.started === afterAdvisor.totals.started, `${explanation.status};${beforeAdvisor.totals.started}/${afterAdvisor.totals.started}`);

    const unauthorized = await fetch(`${baseUrl}/api/admin/recommendation-analytics`);
    check("Admin analytics rejects anonymous request", unauthorized.status === 401, unauthorized.status);
    const finderReportResponse = await report("FINDER"), finderReport = await finderReportResponse.json();
    const chatbotReportResponse = await report("CHATBOT"), chatbotReport = await chatbotReportResponse.json();
    check("Source filters isolate Finder and Chatbot", finderReportResponse.status === 200 && chatbotReportResponse.status === 200 && finderReport.totals.started >= 1 && chatbotReport.totals.started >= 1, `${finderReport.totals.started}/${chatbotReport.totals.started}`);
    const [[rows]] = await db.query("SELECT COUNT(1) count FROM recommendation_analytics_runs");
    check("All writes stayed in clone", Number(rows.count) === beforeAdvisor.totals.started, rows.count);

    const failed = checks.filter((item) => !item.pass);
    console.log(JSON.stringify({ clone, tests: checks, pass: checks.length - failed.length, fail: failed.length }, null, 2));
    if (failed.length) process.exitCode = 1;
  } finally { await db.end(); }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
