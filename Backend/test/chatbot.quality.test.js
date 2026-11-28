const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { routeChatbotIntent } = require("../services/chatbotIntentRouter");

const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "chatbotQualityCases.json"), "utf8"));

test("frozen quality fixture has 18 unique realistic conversations", () => {
  assert.equal(fixture.cases.length, 18); assert.equal(new Set(fixture.cases.map((item) => item.id)).size, 18);
  assert.equal(fixture.cases.every((item) => item.message && item.intent && item.path), true);
});

for (const item of fixture.cases) test(`${item.id} routes safely: ${item.intent}`, () => {
  const routed = routeChatbotIntent(item.message);
  assert.equal(routed.intent, item.intent);
  assert.equal(routed.resolved, item.path === "DETERMINISTIC");
});
