const express = require("express");
const db = require("../config/db").promise();
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");
const { lowStock, maxStock, adjustmentKeyPattern, inventoryError, changeStock, lockCurrentAdmin } = require("../services/inventory");

const router = express.Router();
router.use(authenticate, requireAdmin);
const integerId = (value) => /^[1-9]\d{0,9}$/.test(String(value)) && Number(value) <= maxStock;
const pageSize = 20;

function sendError(res, error) {
  return res.status(error.status || 500).json({
    message: error.status ? error.message : "Không thể xử lý dữ liệu tồn kho.",
    ...(error.publicCode ? { code: error.publicCode } : {}),
  });
}

router.get("/", async (req, res) => {
  const page = req.query.page ?? "1";
  const stock = req.query.stock ?? "";
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  if (!integerId(page) || !["", "low", "out", "available"].includes(stock) || search.length > 100) {
    return sendError(res, inventoryError(400, "Bộ lọc tồn kho không hợp lệ."));
  }
  const filters = {
    "": "", low: " AND v.stock BETWEEN 1 AND ?", out: " AND v.stock = 0", available: " AND v.stock > ?",
  };
  try {
    const [rows] = await db.execute(
      `SELECT v.variant_id, v.product_id, v.color, v.size, v.stock, p.product_name, p.sku
       FROM product_variants v JOIN products p ON p.product_id = v.product_id
       WHERE LOCATE(?, CONCAT_WS(' ', p.product_name, p.sku, v.color, v.size)) > 0${filters[stock]}
       ORDER BY p.product_name, v.variant_id LIMIT ? OFFSET ?`,
      [search, ...(["low", "available"].includes(stock) ? [lowStock] : []), pageSize + 1, (Number(page) - 1) * pageSize],
    );
    res.json({ items: rows.slice(0, pageSize), has_next: rows.length > pageSize, low_stock_threshold: lowStock });
  } catch (error) { sendError(res, error); }
});

router.get("/:id/movements", async (req, res) => {
  const page = req.query.page ?? "1";
  if (!integerId(req.params.id) || !integerId(page)) return sendError(res, inventoryError(400, "Biến thể hoặc trang không hợp lệ."));
  try {
    const [rows] = await db.execute(
      `SELECT movement_id, variant_id, order_id, actor_user_id, movement_type, stock_before, stock_after,
              quantity_delta, reason, DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS created_at
       FROM inventory_movements WHERE variant_id = ? ORDER BY movement_id DESC LIMIT ? OFFSET ?`,
      [Number(req.params.id), pageSize + 1, (Number(page) - 1) * pageSize],
    );
    res.json({ items: rows.slice(0, pageSize), has_next: rows.length > pageSize });
  } catch (error) { sendError(res, error); }
});

router.post("/:id/adjustments", async (req, res) => {
  const id = Number(req.params.id);
  const { quantity_delta: delta, reason: input } = req.body || {};
  const reason = typeof input === "string" ? input.trim() : "";
  const key = req.get("X-Inventory-Adjustment-Key")?.toLowerCase();
  if (!integerId(req.params.id) || !Number.isSafeInteger(delta) || !delta || Math.abs(delta) > maxStock ||
      reason.length < 3 || reason.length > 255 || !adjustmentKeyPattern.test(key || "")) {
    return sendError(res, inventoryError(400, "Nhập số lượng khác 0, lý do từ 3 đến 255 ký tự và khóa yêu cầu hợp lệ."));
  }
  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    await lockCurrentAdmin(connection, req.user);
    const [[prior]] = await connection.execute(
      `SELECT movement_id, variant_id, actor_user_id, quantity_delta, reason, stock_before, stock_after
       FROM inventory_movements WHERE adjustment_key = ?`, [key],
    );
    if (prior) {
      if (prior.variant_id !== id || prior.actor_user_id !== req.user.user_id || prior.quantity_delta !== delta || prior.reason !== reason) {
        throw inventoryError(409, "Khóa yêu cầu đã được dùng cho điều chỉnh khác.");
      }
      await connection.commit();
      return res.json({ movement_id: prior.movement_id, stock_before: prior.stock_before, stock_after: prior.stock_after, duplicate: true });
    }
    const [[variant]] = await connection.execute("SELECT stock FROM product_variants WHERE variant_id = ? FOR UPDATE", [id]);
    if (!variant) throw inventoryError(404, "Không tìm thấy biến thể.");
    const result = await changeStock(connection, { variantId: id, before: Number(variant.stock), delta,
      actor: req.user.user_id, type: "adjustment", reason, key });
    await connection.commit();
    return res.status(201).json(result);
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {});
    return sendError(res, error.code === "ER_DUP_ENTRY" ? inventoryError(409, "Khóa yêu cầu đã được sử dụng.") : error);
  } finally { connection?.release(); }
});

module.exports = router;
