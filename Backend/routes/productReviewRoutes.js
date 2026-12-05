const express = require("express");
const db = require("../config/db").promise();
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");

const productReviews = express.Router();
const adminProductReviews = express.Router();
const fields = "review_id, product_id, rating, comment, is_visible, created_at, updated_at";
const purchaseExists = `EXISTS (
  SELECT 1 FROM orders o
  JOIN order_details od ON od.order_id = o.order_id
  WHERE o.user_id = ? AND o.status = 'Completed' AND od.product_id = p.product_id
)`;

const fail = (res, status, code, message) => res.status(status).json({ code, message });
const invalid = (res) => fail(res, 400, "INVALID_REVIEW_INPUT", "Dữ liệu đánh giá không hợp lệ.");
const missing = (res) => fail(res, 404, "REVIEW_NOT_FOUND", "Không tìm thấy sản phẩm hoặc đánh giá.");
const purchaseRequired = (res) => fail(res, 403, "COMPLETED_PURCHASE_REQUIRED",
  "Bạn cần mua sản phẩm trong đơn hàng đã hoàn thành.");
const validInteger = (value, max) => typeof value === "string" && /^[1-9]\d*$/.test(value) && Number(value) <= max;

function pagination(query) {
  const { page = "1", limit = "20" } = query;
  if (!validInteger(page, 10000) || !validInteger(limit, 50)) return null;
  return { page: Number(page), limit: Number(limit), offset: (Number(page) - 1) * Number(limit) };
}

const handle = (operation) => async (req, res) => {
  const { productId, reviewId } = req.params;
  if ([productId, reviewId].some((id) => id !== undefined && !validInteger(id, 2147483647))) return invalid(res);
  try {
    return await operation(req, res);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY" && req.method === "POST") {
      return fail(res, 409, "REVIEW_EXISTS", "Bạn đã đánh giá sản phẩm này.");
    }
    return fail(res, 500, "REVIEWS_UNAVAILABLE", "Không thể xử lý đánh giá lúc này.");
  }
};

const requireCustomer = (req, res, next) => Number(req.user.role_id) === 2
  ? next() : fail(res, 403, "CUSTOMER_REQUIRED", "Chức năng đánh giá dành cho khách hàng.");

productReviews.get("/:productId/reviews", handle(async (req, res) => {
  const paging = pagination(req.query);
  if (!paging) return invalid(res);
  const id = Number(req.params.productId);
  const [rows] = await db.query(`
    SELECT totals.total_reviews, totals.average_rating, page_rows.*
    FROM products p
    CROSS JOIN (
      SELECT COUNT(*) AS total_reviews, AVG(rating) AS average_rating
      FROM product_reviews WHERE product_id = ? AND is_visible = 1
    ) totals
    LEFT JOIN (
      SELECT review_id, rating, comment, created_at, updated_at
      FROM product_reviews WHERE product_id = ? AND is_visible = 1
      ORDER BY created_at DESC, review_id DESC LIMIT ? OFFSET ?
    ) page_rows ON TRUE
    WHERE p.product_id = ? AND p.status = 1
    ORDER BY page_rows.created_at DESC, page_rows.review_id DESC
  `, [id, id, paging.limit, paging.offset, id]);
  if (!rows.length) return missing(res);
  const { total_reviews, average_rating } = rows[0];
  return res.json({
    page: paging.page,
    limit: paging.limit,
    total_reviews: Number(total_reviews),
    average_rating: average_rating === null ? null : Number(average_rating),
    items: rows.flatMap(({ review_id, rating, comment, created_at, updated_at }) =>
      review_id === null ? [] : [{ review_id, rating, comment, created_at, updated_at }]),
  });
}));

async function eligibility(productId, userId) {
  const [[product]] = await db.execute(`
    SELECT ${purchaseExists} AS can_review
    FROM products p WHERE p.product_id = ? AND p.status = 1
  `, [userId, productId]);
  return product;
}

const own = "/:productId/reviews/me";
productReviews.get(own, authenticate, requireCustomer, handle(async (req, res) => {
  const id = Number(req.params.productId);
  const user = req.user.user_id;
  const product = await eligibility(id, user);
  if (!product) return missing(res);
  const [[review]] = await db.execute(`
    SELECT ${fields} FROM product_reviews WHERE product_id = ? AND user_id = ?
  `, [id, user]);
  return res.json({ can_review: Boolean(product.can_review), review: review ?? null });
}));

const validateContent = (req, res, next) => {
  const { rating, comment } = req.body ?? {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || typeof comment !== "string" ||
      Object.keys(req.body).some((key) => key !== "rating" && key !== "comment")) return invalid(res);
  const trimmed = comment.trim();
  if (!trimmed || [...trimmed].length > 1000) return invalid(res);
  res.locals.review = { rating, comment: trimmed };
  next();
};

productReviews.post(own, authenticate, requireCustomer, validateContent, handle(async (req, res) => {
  const id = Number(req.params.productId);
  const user = req.user.user_id;
  const { rating, comment } = res.locals.review;
  const [result] = await db.execute(`
    INSERT INTO product_reviews (product_id, user_id, rating, comment)
    SELECT p.product_id, ?, ?, ? FROM products p
    WHERE p.product_id = ? AND p.status = 1 AND ${purchaseExists}
  `, [user, rating, comment, id, user]);
  if (!result.affectedRows) return await eligibility(id, user) ? purchaseRequired(res) : missing(res);
  return res.status(201).json({ review_id: result.insertId });
}));

productReviews.patch(own, authenticate, requireCustomer, validateContent, handle(async (req, res) => {
  const id = Number(req.params.productId);
  const user = req.user.user_id;
  const { rating, comment } = res.locals.review;
  const [result] = await db.execute(`
    UPDATE product_reviews r JOIN products p ON p.product_id = r.product_id
    SET r.rating = ?, r.comment = ?
    WHERE p.product_id = ? AND p.status = 1 AND r.user_id = ? AND ${purchaseExists}
  `, [rating, comment, id, user, user]);
  if (result.affectedRows) return res.sendStatus(204);
  const product = await eligibility(id, user);
  return product && !product.can_review ? purchaseRequired(res) : missing(res);
}));

adminProductReviews.use(authenticate, requireAdmin);
adminProductReviews.get("/", handle(async (req, res) => {
  const paging = pagination(req.query);
  if (!paging) return invalid(res);
  const [items] = await db.query(`
    SELECT r.review_id, r.product_id, r.rating, r.comment, r.is_visible, r.created_at, r.updated_at,
           p.product_name, u.full_name AS reviewer_name
    FROM product_reviews r
    JOIN products p ON p.product_id = r.product_id
    JOIN users u ON u.user_id = r.user_id
    ORDER BY r.created_at DESC, r.review_id DESC LIMIT ? OFFSET ?
  `, [paging.limit, paging.offset]);
  const [[{ total_reviews }]] = await db.execute("SELECT COUNT(*) AS total_reviews FROM product_reviews");
  return res.json({ page: paging.page, limit: paging.limit, total_reviews: Number(total_reviews), items });
}));

adminProductReviews.patch("/:reviewId/visibility", handle(async (req, res) => {
  const visible = req.body?.is_visible;
  if (typeof visible !== "boolean" || Object.keys(req.body).length !== 1) return invalid(res);
  const [result] = await db.execute(
    "UPDATE product_reviews SET is_visible = ? WHERE review_id = ?", [Number(visible), Number(req.params.reviewId)],
  );
  return result.affectedRows ? res.sendStatus(204) : missing(res);
}));

module.exports = { productReviews, adminProductReviews };
