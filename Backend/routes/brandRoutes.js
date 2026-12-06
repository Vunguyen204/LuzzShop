const { sendDatabaseError } = require("../middleware/databaseError");
const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { imageSql, pinVariantImages } = require("../services/productImage");
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");

router.get("/", (req, res) => {
  const sql = `
    SELECT *
    FROM brands
    ORDER BY brand_name ASC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi xử lý thương hiệu");
    }

    res.json(results);
  });
});

router.post("/", authenticate, requireAdmin, (req, res) => {
  const { brand_name, slug, logo_url, status } = req.body;

  const sql = `
    INSERT INTO brands
    (
      brand_name,
      slug,
      logo_url,
      status
    )
    VALUES (?, ?, ?, ?)
  `;

  db.query(sql, [brand_name, slug, logo_url, status], (err) => {
    if (err) return sendDatabaseError(res, "Lỗi xử lý thương hiệu");

    res.json({
      message: "Thêm thương hiệu thành công",
    });
  });
});

router.put("/:id", authenticate, requireAdmin, async (req, res) => {
  const { id } = req.params;

  const { brand_name, slug, logo_url, status } = req.body;

  const sql = `
    UPDATE brands
    SET
      brand_name = ?,
      slug = ?,
      logo_url = ?,
      status = ?
    WHERE brand_id = ?
  `;

  let connection;
  try {
    connection = await db.promise().getConnection();
    await connection.beginTransaction();
    const [[current]] = await connection.execute("SELECT slug, logo_url FROM brands WHERE brand_id=? FOR UPDATE",[id]);
    if (current && current.slug !== slug) {
      const [products] = await connection.execute("SELECT product_id FROM products WHERE brand_id=? FOR UPDATE",[id]);
      for (const product of products) await pinVariantImages(connection,product.product_id);
      await connection.execute(`UPDATE products p JOIN brands b ON p.brand_id=b.brand_id
        SET p.image_url=COALESCE(${imageSql("p.image_url","b.slug")},p.image_url)
        WHERE p.brand_id=? AND p.image_url IS NOT NULL`,[id]);
    }
    const nextLogo = logo_url === undefined ? current?.logo_url ?? null : logo_url;
    await connection.execute(sql,[brand_name,slug,nextLogo,status,id]);
    await connection.commit();
    res.json({message:"Cập nhật thành công"});
  } catch {
    if (connection) await connection.rollback().catch(() => connection.destroy());
    res.status(500).json({message:"Không thể cập nhật thương hiệu."});
  } finally {
    connection?.release();
  }
});

router.delete("/:id", authenticate, requireAdmin, (req, res) => {
  db.query("DELETE FROM brands WHERE brand_id = ?", [req.params.id], (err) => {
    if (err) return sendDatabaseError(res, "Lỗi xử lý thương hiệu");

    res.json({
      message: "Xóa thành công",
    });
  });
});

module.exports = router;
