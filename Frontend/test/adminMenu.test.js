import { test } from "node:test";
import assert from "node:assert/strict";
import { filterMenus, validateMenu } from "../src/pages/adminMenuPage/menuForm.js";

const menus = [
  { menu_id: 1, menu_name: "Trang chủ", slug: "/", status: 1 },
  { menu_id: 2, menu_name: "Sản phẩm", slug: "/products", status: "0" },
  { menu_id: 3, menu_name: "Tư vấn", slug: "/paddle-finder", status: 1 },
];
const valid = { menu_name: " Menu mẫu ", slug: " /SA L/", ordering: "0", status: "0" };

test("filter by Vietnamese name, path and hidden status while preserving API ordering", () => {
  assert.deepEqual(filterMenus(menus, " SẢN ", ""), [menus[1]]);
  assert.deepEqual(filterMenus(menus, "/PROD", "0"), [menus[1]]);
  assert.deepEqual(filterMenus(menus, "/PROD", "1"), []);
  assert.deepEqual(filterMenus(menus, "", "1"), [menus[0], menus[2]]);
});

test("preserve menu fields and normalize path using the API rules", () => {
  assert.deepEqual(validateMenu(valid, menus).payload, { menu_name: "Menu mẫu", slug: "/sa l", ordering: 0, status: 0 });
  assert.deepEqual(validateMenu({ ...valid, slug: "/" }, menus, 1).errors, {});
  assert.ok(validateMenu({ ...valid, slug: "/PRODUCTS/" }, menus, 1).errors.slug);
});

test("report errors for blank name, relative path, invalid ordering and status", () => {
  assert.deepEqual(Object.keys(validateMenu({ menu_name: " ", slug: "products", ordering: "-1.1", status: "2" }, []).errors),
    ["menu_name", "slug", "ordering", "status"]);
  assert.ok(validateMenu({ ...valid, ordering: "" }, menus).errors.ordering);
});
