const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");

const normalizeMenuInput = (body = {}) => {
  const menuName = String(body.menu_name ?? "").trim();
  const rawSlug = String(body.slug ?? "").trim();
  const slug = (rawSlug.replace(/\/+$/, "") || "/").toLowerCase();
  const ordering = Number(body.ordering);
  const status = Number(body.status);

  if (!menuName) return { error: "Tên menu không được để trống" };
  if (!rawSlug.startsWith("/")) return { error: "Slug menu phải bắt đầu bằng /" };
  if (!Number.isInteger(ordering) || ordering < 0) {
    return { error: "Thứ tự menu phải là số nguyên không âm" };
  }
  if (![0, 1].includes(status)) return { error: "Trạng thái menu không hợp lệ" };

  return { value: { menuName, slug, ordering, status } };
};

const sendDatabaseError = (res, message) => res.status(500).json({ message });

router.get("/", (req, res) => {
  const sql = `
    SELECT *
    FROM menus
    ORDER BY ordering
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi lấy menu");
    }

    res.json(results);
  });
});

router.get("/active", (req, res) => {
  const sql = `
    SELECT *
    FROM menus
    WHERE status = 1
    ORDER BY ordering
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi lấy menu đang hiển thị");
    }

    res.json(results);
  });
});

router.post("/", authenticate, requireAdmin, (req, res) => {
  const normalized = normalizeMenuInput(req.body);
  if (normalized.error) return res.status(400).json({ message: normalized.error });
  const { menuName, slug, ordering, status } = normalized.value;

  db.query("SELECT menu_id FROM menus WHERE LOWER(CASE WHEN slug <> '/' THEN TRIM(TRAILING '/' FROM slug) ELSE slug END) = ? LIMIT 1", [slug], (checkError, rows) => {
    if (checkError) return sendDatabaseError(res, "Lỗi kiểm tra slug menu");
    if (rows.length) return res.status(409).json({ message: "Slug menu đã tồn tại" });

    const sql = `INSERT INTO menus (menu_name, slug, ordering, status) VALUES (?, ?, ?, ?)`;
    db.query(sql, [menuName, slug, ordering, status], (err) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi thêm menu");
    }

      res.status(201).json({
        message: "Thêm menu thành công",
      });
    });
  });
});

router.put("/:id", authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const normalized = normalizeMenuInput(req.body);
  if (normalized.error) return res.status(400).json({ message: normalized.error });
  const { menuName, slug, ordering, status } = normalized.value;

  db.query(
    "SELECT menu_id FROM menus WHERE LOWER(CASE WHEN slug <> '/' THEN TRIM(TRAILING '/' FROM slug) ELSE slug END) = ? AND menu_id <> ? LIMIT 1",
    [slug, id],
    (checkError, rows) => {
      if (checkError) return sendDatabaseError(res, "Lỗi kiểm tra slug menu");
      if (rows.length) return res.status(409).json({ message: "Slug menu đã tồn tại" });

      const sql = `UPDATE menus SET menu_name = ?, slug = ?, ordering = ?, status = ? WHERE menu_id = ?`;

      db.query(sql, [menuName, slug, ordering, status, id], (err, result) => {
        if (err) return sendDatabaseError(res, "Lỗi cập nhật menu");
        if (!result.affectedRows) return res.status(404).json({ message: "Không tìm thấy menu" });

        res.json({ message: "Cập nhật menu thành công" });
      });
    });
});

router.delete("/:id", authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;

  const sql = `
    DELETE FROM menus
    WHERE menu_id = ?
  `;

  db.query(sql, [id], (err, result) => {
    if (err) return sendDatabaseError(res, "Lỗi xóa menu");
    if (!result.affectedRows) return res.status(404).json({ message: "Không tìm thấy menu" });

    res.json({
      message: "Xóa menu thành công",
    });
  });
});

module.exports = router;
