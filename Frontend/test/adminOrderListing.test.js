import assert from "node:assert/strict";
import test from "node:test";
import { orderListing } from "../src/pages/adminOrderPage/orderListing.js";

const orders = Array.from({ length: 46 }, (_, index) => {
  const order_id = 46 - index;
  return {
    order_id, full_name: order_id === 3 ? "Nguyễn Văn An" : "Khách mẫu",
    phone: order_id === 5 ? "090 123 4567" : "",
    order_date: new Date(Date.UTC(2026, 0, order_id)).toISOString(),
    status: order_id % 2 ? "Pending" : "Completed",
  };
});
const filters = { search: "", status: "", sort: "newest" };

test("finds displayed order codes, names and formatted phone numbers", () => {
  for (const [search, id] of [["#DH46", 46], ["NGUYỄN VĂN AN", 3], ["0901234567", 5]]) {
    assert.deepEqual(orderListing(orders, { ...filters, search }, 1).items.map((row) => row.order_id), [id]);
  }
});

test("filters and sorts the full dataset before paging, including invalid and empty pages", () => {
  const match = { ...filters, status: "Pending", sort: "oldest" };
  const first = orderListing(orders, match, 1);
  const last = orderListing(orders, match, 99);
  assert.deepEqual([first.from, first.to, first.total, last.page, last.from, last.to], [1, 20, 23, 2, 21, 23]);
  assert.deepEqual(last.items.map((row) => row.order_id), [41, 43, 45]);
  assert.equal(orderListing([{ ...orders[0], order_id: 99, order_date: null }, ...orders], { ...filters, sort: "oldest" }, 3).items.at(-1).order_id, 99);
  assert.equal(orders[0].order_id, 46);
  assert.deepEqual(orderListing(orders, { ...filters, search: "không có" }, 3),
    { items: [], total: 0, page: 1, pages: 0, from: 0, to: 0 });
});
