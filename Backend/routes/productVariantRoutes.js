const { sendDatabaseError } = require("../middleware/databaseError");
const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { maxStock, recordMovement, lockCurrentAdmin } = require("../services/inventory");
const upload = require("../middleware/uploadProduct");
const { resolveImage } = require("../services/productImage");
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");

// Lấy variant theo product
router.get("/:productId", authenticate, requireAdmin, (req, res) => {
  const { productId } = req.params;

  const sql = `
    SELECT *
    FROM product_variants
    WHERE product_id = ?
    ORDER BY variant_id DESC
  `;

  db.query(sql, [productId], (err, results) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi lấy biến thể sản phẩm", true);
    }

    res.json(results);
  });
});


const validStock = (value) => (typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value))) &&
  Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= maxStock;
const validId = (value) => /^[1-9]\d{0,9}$/.test(String(value)) && Number(value) <= maxStock;

router.post("/", authenticate, requireAdmin, async (req, res) => {
  const { product_id, color, size, stock, image_url } = req.body;
  if (!validId(product_id)) return res.status(400).json({ message: "Sản phẩm không hợp lệ." });
  if (image_url && !resolveImage(image_url, "local")) {
    return res.status(400).json({ message: "Đường dẫn ảnh không hợp lệ." });
  }
  if (!validStock(stock)) return res.status(400).json({ field: "stock", message: "Tồn kho phải là số nguyên không âm hợp lệ." });
  let connection;
  try {
    connection = await db.promise().getConnection();
    await connection.beginTransaction();
    await lockCurrentAdmin(connection, req.user);
    const [result] = await connection.execute(
      "INSERT INTO product_variants (product_id, color, size, stock, image_url) VALUES (?, ?, ?, ?, ?)",
      [product_id, color, size || null, Number(stock), image_url ?? null],
    );
    await recordMovement(connection, { variantId: result.insertId, actor: req.user.user_id,
      type: "opening", before: 0, after: Number(stock), reason: "Tồn ban đầu khi tạo biến thể" });
    await connection.commit();
    return res.json({ message: "Thêm biến thể thành công" });
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {});
    return res.status(error.status || 500).json({ message: error.status ? error.message : "Lỗi thêm biến thể." });
  } finally {
    connection?.release();
  }
});

router.put("/:id", authenticate, requireAdmin, async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: "Biến thể không hợp lệ." });
  const { color, size, image_url } = req.body;
  if (image_url && !resolveImage(image_url, "local")) {
    return res.status(400).json({ message: "Đường dẫn ảnh không hợp lệ." });
  }
  if (Object.hasOwn(req.body, "stock")) {
    return res.status(400).json({ field: "stock", message: "Dùng trang Tồn kho để điều chỉnh số lượng và ghi lý do." });
  }
  try {
    const [result] = await db.promise().execute(
      "UPDATE product_variants SET color = ?, size = ?, image_url = ? WHERE variant_id = ?",
      [color, size || null, image_url ?? null, req.params.id],
    );
    if (!result.affectedRows) return res.status(404).json({ message: "Không tìm thấy biến thể." });
    return res.json({ message: "Cập nhật biến thể thành công" });
  } catch {
    return res.status(500).json({ message: "Lỗi cập nhật biến thể." });
  }
});

router.delete("/:id", authenticate, requireAdmin, async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: "Biến thể không hợp lệ." });
  try {
    const [result] = await db.promise().execute("DELETE FROM product_variants WHERE variant_id = ? AND stock = 0", [req.params.id]);
    if (!result.affectedRows) {
      const [[variant]] = await db.promise().execute("SELECT variant_id FROM product_variants WHERE variant_id = ?", [req.params.id]);
      return variant
        ? res.status(409).json({ message: "Biến thể còn tồn kho nên không thể xóa." })
        : res.status(404).json({ message: "Không tìm thấy biến thể." });
    }
    return res.json({ message: "Xóa biến thể thành công" });
  } catch (error) {
    if (error.errno === 1451) {
      return res.status(409).json({ message: "Biến thể có đơn hàng hoặc lịch sử tồn kho nên không thể xóa." });
    }
    return res.status(500).json({ message: "Lỗi xóa biến thể." });
  }
});

// Upload ảnh variant
router.post("/upload/image", authenticate, requireAdmin, upload.single("image"), (req, res) => {
  const brandSlug = req.body.brand_slug;

  if (!brandSlug) {
    return res.status(400).json({
      message: "Thiếu brand_slug",
    });
  }

  if (!req.file) {
    return res.status(400).json({
      message: "Chưa chọn ảnh",
    });
  }

  res.json({
    image_url: `/uploads/products/${brandSlug}/${req.file.filename}`,
  });
});

module.exports = router;
