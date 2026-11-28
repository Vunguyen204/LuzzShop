const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { createChatbotController } = require("../controllers/chatbotController");
const { chatbotBodyLimit, chatbotLimits, resetChatbotLimitsForTests } = require("../middleware/chatbotLimits");
const { ChatSessionError } = require("../services/chatbotSessionStore");

const start = async (service) => {
  resetChatbotLimitsForTests(); const app = express(); app.use(express.json({ limit: "32kb" })); const controller = createChatbotController(service);
  app.post("/api/chatbot/messages", chatbotBodyLimit, chatbotLimits, controller.messages);
  app.post("/api/chatbot/sessions/:sessionId/reset", chatbotBodyLimit, chatbotLimits, controller.reset);
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  return { server, base: `http://127.0.0.1:${server.address().port}/api/chatbot` };
};
const post = (url, body, headers = {}) => fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

test("POST /api/chatbot/messages enforces strict contract and hides internal errors", async () => {
  const service = {
    handle: async (input) => ({ status: "OK", intent: "GREETING", session: { id: "abcdefghijklmnopqrstuv", expires_in_seconds: 1200, turn: 1 }, reply: { text: input.message, format: "PLAIN_TEXT" } }),
    reset: () => ({ status: "OK" }),
  };
  const { server, base } = await start(service);
  try {
    const valid = await post(`${base}/messages`, { message: "Xin chào", client_message_id: "123e4567-e89b-42d3-a456-426614174000" }); assert.equal(valid.status, 200);
    const invalid = await post(`${base}/messages`, { message: "Xin chào", history: [] }); assert.equal(invalid.status, 400); assert.equal((await invalid.json()).code, "VALIDATION_ERROR");
    service.handle = async () => { throw new Error("SQL secret should not leak"); };
    const failed = await post(`${base}/messages`, { message: "Xin chào" }); assert.equal(failed.status, 500); assert.doesNotMatch(JSON.stringify(await failed.json()), /SQL secret/);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test("session ownership errors map to 409 and reset requires owner header", async () => {
  const service = { handle: async () => { throw new ChatSessionError("SESSION_OWNERSHIP_MISMATCH", "Không thể xác minh quyền sở hữu phiên"); }, reset: () => { throw new ChatSessionError("SESSION_OWNERSHIP_MISMATCH", "Không thể xác minh quyền sở hữu phiên"); } };
  const { server, base } = await start(service);
  try {
    const message = await post(`${base}/messages`, { session_id: "abcdefghijklmnopqrstuv", message: "Xin chào" }); assert.equal(message.status, 409);
    const reset = await post(`${base}/sessions/abcdefghijklmnopqrstuv/reset`, {}, { "x-chat-session-owner": "wrong" }); assert.equal(reset.status, 409);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test("chatbot rate limiter returns 429 without invoking unbounded work", async () => {
  let calls = 0; const service = { handle: async () => { calls += 1; return { status: "OK" }; }, reset: () => ({ status: "OK" }) };
  const { server, base } = await start(service);
  try {
    let last; for (let index = 0; index < 21; index += 1) last = await post(`${base}/messages`, { message: "Xin chào" }, { "x-chat-session-owner": "rate-owner" });
    assert.equal(last.status, 429); assert.equal((await last.json()).code, "CHAT_RATE_LIMITED"); assert.equal(calls, 20);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test("chatbot concurrency guard bounds simultaneous requests per owner", async () => {
  let release; const gate = new Promise((resolve) => { release = resolve; });
  const service = { handle: async () => { await gate; return { status: "OK" }; }, reset: () => ({ status: "OK" }) };
  const { server, base } = await start(service);
  try {
    const headers = { "x-chat-session-owner": "concurrency-owner" };
    const first = post(`${base}/messages`, { message: "Xin chào" }, headers); const second = post(`${base}/messages`, { message: "Xin chào" }, headers);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const third = await post(`${base}/messages`, { message: "Xin chào" }, headers); assert.equal(third.status, 429); assert.equal((await third.json()).code, "LOCAL_QUEUE_FULL");
    release(); assert.equal((await first).status, 200); assert.equal((await second).status, 200);
  } finally { release(); await new Promise((resolve) => server.close(resolve)); }
});
