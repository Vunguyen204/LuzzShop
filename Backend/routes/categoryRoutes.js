const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");

function categoryDatabaseError(res, operation, message, error) {
  const code = typeof error?.code === "string" && /^(?:ER_[A-Z0-9_]+|PROTOCOL_[A-Z0-9_]+|ECONNREFUSED|ETIMEDOUT)$/.test(error.code)
    ? error.code
    : "UNKNOWN";
  console.error("Category database operation failed", { operation, code });
  return res.status(500).json({ message });
}

router.get("/", (req, res) => {
  const sql = `
    SELECT 
      c.*,
      p.category_name AS parent_name
    FROM categories c
    LEFT JOIN categories p 
      ON c.parent_id = p.category_id
    ORDER BY c.parent_id IS NOT NULL, c.ordering ASC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return categoryDatabaseError(res, "list", "Lỗi lấy danh mục", err);
    }

    res.json(results);
  });
});

router.get("/parents", (req, res) => {
  const sql = `
    SELECT *
    FROM categories
    WHERE parent_id IS NULL
    ORDER BY ordering ASC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return categoryDatabaseError(res, "list-parents", "Lỗi lấy danh mục cha", err);
    }

    res.json(results);
  });
});

router.get("/:slug", (req, res) => {
  const { slug } = req.params;

  const sql = "SELECT * FROM categories WHERE slug = ?";

  db.query(sql, [slug], (err, results) => {
    if (err) {
      return categoryDatabaseError(res, "get-by-slug", "Lỗi lấy danh mục", err);
    }

    if (results.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy danh mục",
      });
    }

    res.json(results[0]);
  });
});

const nullable = (value) => value === "" ? null : value;

function parentError(categories, categoryId, parentId) {
  const visited = new Set(categoryId == null ? [] : [categoryId]);
  for (let ancestor = parentId; ancestor !== null; ancestor = categories.get(ancestor).parent_id) {
    if (visited.has(ancestor)) return "Danh mục cha không được tạo vòng lặp phân cấp.";
    if (!categories.has(ancestor)) return "Danh mục cha không tồn tại.";
    visited.add(ancestor);
  }
  return null;
}

async function saveCategory(req, res) {
  const updating = req.params.id !== undefined;
  const categoryId = updating ? Number(req.params.id) : null;
  const { category_name, slug, ordering, status, parent_id, description } = req.body;
  const rawParent = nullable(parent_id);
  const parentId = typeof rawParent === "string" && /^\d+$/.test(rawParent) ? Number(rawParent) : rawParent;
  if (parentId != null && (!Number.isSafeInteger(parentId) || parentId < 1)) {
    return res.status(400).json({ field: "parent_id", message: "Danh mục cha không hợp lệ." });
  }

  let connection;
  try {
    connection = await db.promise().getConnection();
    await connection.beginTransaction();
    // Lock the hierarchy in primary-key order so concurrent moves cannot validate against stale parents.
    const [rows] = await connection.query("SELECT category_id, parent_id, description FROM categories ORDER BY category_id FOR UPDATE");
    const categories = new Map(rows.map((row) => [row.category_id, row]));
    const current = categories.get(categoryId);
    if (updating && !current) {
      await connection.rollback();
      return res.status(404).json({ message: "Không tìm thấy danh mục." });
    }

    if (parentId != null) {
      const message = parentError(categories, categoryId, parentId);
      if (message) {
        await connection.rollback();
        return res.status(400).json({ field: "parent_id", message });
      }
    }
    const parent = parentId === undefined ? current?.parent_id ?? null : parentId;
    const details = description === undefined ? current?.description ?? null : nullable(description);
    const fields = [category_name, slug, ordering, status, parent, details];
    if (updating) {
      await connection.query(
        "UPDATE categories SET category_name = ?, slug = ?, ordering = ?, status = ?, parent_id = ?, description = ? WHERE category_id = ?",
        [...fields, categoryId],
      );
    } else {
      await connection.query(
        "INSERT INTO categories (category_name, slug, ordering, status, parent_id, description) VALUES (?, ?, ?, ?, ?, ?)",
        fields,
      );
    }
    await connection.commit();
    res.json({ message: updating ? "Cập nhật thành công" : "Thêm danh mục thành công" });
  } catch (error) {
    if (connection) await connection.rollback().catch(() => connection.destroy());
    return categoryDatabaseError(res, updating ? "update" : "create",
      updating ? "Lỗi cập nhật danh mục" : "Lỗi thêm danh mục", error);
  } finally {
    connection?.release();
  }
}

router.post("/", authenticate, requireAdmin, saveCategory);
router.put("/:id", authenticate, requireAdmin, saveCategory);

router.delete("/:id", authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;

  db.query("DELETE FROM categories WHERE category_id = ?", [id], (err) => {
    if (err) return categoryDatabaseError(res, "delete", "Lỗi xóa danh mục", err);

    res.json({
      message: "Xóa thành công",
    });
  });
});

module.exports = router;
