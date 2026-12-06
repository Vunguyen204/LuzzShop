const express = require("express");
const db = require("../config/db").promise();
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");
const { maxAmount, priceToCents, readPolicy } = require("../services/shippingPolicy");

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get("/", async (_req, res) => {
  try {
    const policy = await readPolicy(db);
    if (!policy) return res.status(503).json({ message: "Chính sách vận chuyển hiện không khả dụng." });
    res.json(policy);
  } catch {
    res.status(500).json({ message: "Không thể tải chính sách vận chuyển." });
  }
});

router.put("/", async (req, res) => {
  const { flat_fee: fee, free_shipping_threshold: threshold, is_active: active, expected_version: expected } = req.body || {};
  const validAmount = (value) => Number.isSafeInteger(value) && value >= 0 && value <= maxAmount;
  if (Object.keys(req.body || {}).length !== 4 || !validAmount(fee) || !validAmount(threshold) ||
      typeof active !== "boolean" || !Number.isSafeInteger(expected) || expected < 1 || expected > 4294967295) {
    return res.status(400).json({ message: "Phí, ngưỡng miễn phí, trạng thái hoặc phiên bản không hợp lệ." });
  }
  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    const policy = await readPolicy(connection, " FOR UPDATE");
    if (!policy) {
      await connection.rollback();
      return res.status(503).json({ message: "Chính sách vận chuyển hiện không khả dụng." });
    }
    const unchanged = priceToCents(policy.flat_fee) === fee * 100 &&
      priceToCents(policy.free_shipping_threshold) === threshold * 100 && policy.is_active === active;
    if (unchanged) {
      await connection.commit();
      return res.json(policy);
    }
    if (policy.version !== expected) {
      await connection.rollback();
      return res.status(409).json({ message: "Chính sách đã thay đổi. Vui lòng kiểm tra lại.", policy });
    }
    await connection.execute(
      "UPDATE shipping_policy SET flat_fee = ?, free_shipping_threshold = ?, is_active = ?, version = version + 1 WHERE policy_id = 1",
      [fee, threshold, Number(active)],
    );
    const updated = await readPolicy(connection);
    await connection.commit();
    res.json(updated);
  } catch {
    if (connection) await connection.rollback().catch(() => {});
    res.status(500).json({ message: "Không thể cập nhật chính sách vận chuyển." });
  } finally {
    connection?.release();
  }
});

module.exports = router;
