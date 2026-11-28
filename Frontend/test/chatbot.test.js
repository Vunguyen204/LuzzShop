import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CHATBOT_STORAGE_KEYS, canSubmitChat, chatbotErrorMessage, clearChatSession, finderProgress, nextChatView, normalizeSuggestions, readChatSession, safeProductPath, writeChatSession } from "../src/config/chatbot.js";

const storage = () => { const values = new Map(); return { getItem: (key) => values.get(key) || null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) }; };

test("widget view actions and submission guard prevent duplicates", () => {
  assert.equal(nextChatView("open"), "open"); assert.equal(nextChatView("minimize"), "minimized"); assert.equal(nextChatView("close"), "closed");
  assert.equal(canSubmitChat("Xin chào", false), true); assert.equal(canSubmitChat("Xin chào", true), false); assert.equal(canSubmitChat("   ", false), false);
});
test("session capability stays in session storage and can be cleared", () => {
  const target = storage(); writeChatSession({ sessionId: "session-opaque-123456789", ownerToken: "owner-secret" }, target);
  assert.deepEqual(readChatSession(target), { sessionId: "session-opaque-123456789", ownerToken: "owner-secret" });
  assert.equal(target.getItem(CHATBOT_STORAGE_KEYS.ownerToken), "owner-secret"); clearChatSession(target); assert.deepEqual(readChatSession(target), { sessionId: null, ownerToken: null });
});
test("quick replies, Finder progress and errors follow backend contract", () => {
  assert.deepEqual(normalizeSuggestions(["So sánh", { id: "missing", text: "Dữ liệu nào còn thiếu?" }]), [{ id: "suggestion-0", text: "So sánh" }, { id: "missing", text: "Dữ liệu nào còn thiếu?" }]);
  assert.deepEqual(finderProgress({ intent: "PADDLE_RECOMMENDATION", required_fields: ["budget_vnd", "play_style"] }), { completed: 4, total: 6 });
  assert.equal(chatbotErrorMessage({ response: { data: { code: "SESSION_EXPIRED" } } }).code, "SESSION_EXPIRED");
  assert.equal(chatbotErrorMessage({ response: { data: { code: "CONTEXT_CHANGED" } } }).code, "CONTEXT_CHANGED");
});
test("chat UI renders plain React text and never opts into raw HTML", () => {
  const widget = fs.readFileSync(new URL("../src/components/chatbotWidget/index.jsx", import.meta.url), "utf8");
  const advisor = fs.readFileSync(new URL("../src/components/finderAdvisor/index.jsx", import.meta.url), "utf8");
  assert.equal(widget.includes("dangerouslySetInnerHTML"), false); assert.equal(advisor.includes("dangerouslySetInnerHTML"), false);
});
test("product navigation ignores untrusted paths and only uses validated slugs", () => {
  assert.equal(safeProductPath({ slug: "joola-perseus-pro-iv", path: "javascript:alert(1)" }), "/products/joola-perseus-pro-iv");
  assert.equal(safeProductPath({ slug: "https://evil.example/path", path: "https://evil.example" }), "/products");
  assert.equal(safeProductPath({ slug: "../admin" }), "/products");
});
