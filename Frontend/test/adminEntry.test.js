import assert from "node:assert/strict";
import test from "node:test";
import { AdminRecommendationAnalyticsPage, prepareAdminEntry } from "../src/routes/adminEntry.js";

const routes = [{ path: "recommendation-analytics", component: AdminRecommendationAnalyticsPage }];
const storage = (token, user) => ({ getItem: (key) => key === "token" ? token : user });

test("customer routes never read credentials or start Admin imports", () => {
  const forbidden = { getItem: () => assert.fail("Unexpected credential read") };
  for (const path of ["/", "/products/vot", "/administrator"]) {
    assert.equal(prepareAdminEntry(path, routes, forbidden), null);
  }
});

test("Admin cold entry skips imports for guests, customers and malformed sessions", () => {
  for (const session of [storage(null, null), storage("test", '{"role_id":2}'), storage("test", "{")]) {
    assert.equal(prepareAdminEntry("/admin/recommendation-analytics", routes, session), null);
  }
});
