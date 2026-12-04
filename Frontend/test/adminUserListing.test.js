import assert from "node:assert/strict";
import test from "node:test";
import { roleKind, roleLabel, userListing } from "../src/pages/adminUserPage/userListing.js";

test("classifies real Admin and Customer roles via the role catalog and preserves unknown roles", () => {
  const roles = [{ role_id: 8, role_name: "Admin" }, { role_id: 9, role_name: "Customer" }];
  assert.equal(roleLabel({ role_id: "8" }, roles), "Quản trị viên");
  assert.equal(roleLabel({ role_id: 9 }, roles), "Khách hàng");
  assert.equal(roleKind({ role_name: "User" }, roles), "unknown");
  assert.equal(roleLabel({ role_name: "Auditor" }, roles), "Auditor");
});

test("filters by name, email, phone and role before paging and clamps the last page", () => {
  const users = Array.from({ length: 44 }, (_, id) => ({ user_id: id, role_id: id % 2, full_name: "Nguyễn An", email: `id-${id}@example.invalid`, phone: id === 1 ? "0901234567" : "" }));
  const filtered = userListing(users, "NGUYỄN", "1", 99);
  assert.deepEqual([filtered.from, filtered.to, filtered.total, filtered.page], [21, 22, 22, 2]);
  assert.equal(userListing(users, "id-33@", "", 1).rows[0].user_id, 33);
  assert.equal(userListing(users, "0901234567", "", 1).rows[0].user_id, 1);
  assert.equal(userListing(users, "0901234567", "0", 9).total, 0);
});
