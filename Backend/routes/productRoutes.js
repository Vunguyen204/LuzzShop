const { sendDatabaseError } = require("../middleware/databaseError");
const express = require("express");
const router = express.Router();
const db = require("../config/db");
const upload = require("../middleware/uploadProduct");
const { imageSql, resolveImage, pinVariantImages } = require("../services/productImage");
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");
const { parseCatalogQuery, buildCatalogQuery } = require("../services/catalogQuery");
const { buildBestSellersQuery } = require("../services/bestSellersQuery");
const { loadReferenceRadars } = require("../services/paddleReferenceRadar");
const { loadPublicPaddleSpecs } = require("../services/publicPaddleSpecs");

router.get("/best-sellers", async (req, res) => {
  const query = buildBestSellersQuery(req.query);
  if (!query) return res.status(400).json({ message: "Tham số danh mục không hợp lệ." });
  try {
    const [rows] = await db.promise().execute(query.sql, query.params);
    return res.json({
      mode: rows.length && !rows[0].is_fallback ? "best_sellers" : "featured",
      items: rows.map(({ is_fallback, ...product }) => product),
    });
  } catch {
    return res.status(500).json({ message: "Không thể tải sản phẩm bán chạy." });
  }
});

router.get("/catalog", async (req, res) => {
  const { filters, invalid } = parseCatalogQuery(req.query);
  if (invalid) {
    return res.status(400).json({
      code: "INVALID_CATALOG_QUERY",
      field: invalid,
      message: "Tham số danh mục không hợp lệ.",
    });
  }

  const { sql, params } = buildCatalogQuery(filters);
  try {
    const [rows] = await db.promise().execute(sql, params);
    const totalItems = Number(rows[0].total_items);
    const items = rows.flatMap(({ total_items, ...product }) =>
      product.product_id === null ? [] : [product],
    );
    return res.json({
      items,
      page: filters.page,
      limit: filters.limit,
      total_items: totalItems,
      total_pages: Math.ceil(totalItems / filters.limit),
    });
  } catch {
    return res.status(500).json({ message: "Không thể tải danh mục sản phẩm." });
  }
});

const optionalIdentifier = (value) => typeof value === "string" ? value.trim() || null : value ?? null;

const sendDuplicateProduct = (res, error) => {
  const key = /for key ['`](?:products\.)?(uq_products_sku|uq_products_slug)['`]/i.exec(error.sqlMessage || "")?.[1];
  const field = key === "uq_products_sku" ? "sku" : key === "uq_products_slug" ? "slug" : null;
  return res.status(409).json({
    code: "DUPLICATE_PRODUCT_IDENTIFIER",
    field,
    message: field ? `${field === "sku" ? "SKU" : "Slug"} đã được dùng cho sản phẩm khác.` : "Định danh sản phẩm đã tồn tại.",
  });
};

// Lấy tất cả sản phẩm
router.get("/", (req, res) => {
  const sql = `
    SELECT
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,
      p.status,

      COUNT(pv.variant_id) AS total_variant,
      COALESCE(SUM(pv.stock), 0) AS total_stock,

      ${imageSql("p.image_url", "b.slug")} AS image_url,

      c.category_name,
      c.slug AS category_slug,

      b.brand_name,
      b.slug AS brand_slug

    FROM products p
    LEFT JOIN categories c
      ON p.category_id = c.category_id
    LEFT JOIN brands b
      ON p.brand_id = b.brand_id
    LEFT JOIN product_variants pv
      ON p.product_id = pv.product_id

    WHERE p.status = 1

    GROUP BY
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,
      p.image_url,
      c.category_name,
      c.slug,
      b.brand_name,
      b.slug

    ORDER BY p.product_id DESC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi lấy danh sách sản phẩm", true);
    }

    res.json(results);
  });
});

router.get("/admin", authenticate, requireAdmin, (req, res) => {
  const sql = `
    SELECT
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,
      p.status,

      COUNT(pv.variant_id) AS total_variant,
      COALESCE(SUM(pv.stock), 0) AS total_stock,

      ${imageSql("p.image_url", "b.slug")} AS image_url,

      c.category_name,
      c.slug AS category_slug,

      b.brand_name,
      b.slug AS brand_slug

    FROM products p
    LEFT JOIN categories c
      ON p.category_id = c.category_id
    LEFT JOIN brands b
      ON p.brand_id = b.brand_id
    LEFT JOIN product_variants pv
      ON p.product_id = pv.product_id

    WHERE p.status IN (0,1)

    GROUP BY
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,
      p.image_url,
      c.category_name,
      c.slug,
      b.brand_name,
      b.slug

    ORDER BY p.product_id DESC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi lấy danh sách sản phẩm", true);
    }

    res.json(results);
  });
});

// Lấy 8 sản phẩm nổi bật
router.get("/featured", (req, res) => {
  const sql = `
    SELECT
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,
      p.status,

      COUNT(pv.variant_id) AS total_variant,
      COALESCE(SUM(pv.stock), 0) AS total_stock,

      ${imageSql("p.image_url", "b.slug")} AS image_url,

      c.category_name,
      c.slug AS category_slug,

      b.brand_name,
      b.slug AS brand_slug

    FROM products p
    LEFT JOIN categories c
      ON p.category_id = c.category_id
    LEFT JOIN brands b
      ON p.brand_id = b.brand_id
    LEFT JOIN product_variants pv
      ON p.product_id = pv.product_id

    WHERE p.status = 1

    GROUP BY
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,
      p.image_url,
      c.category_name,
      c.slug,
      b.brand_name,
      b.slug

    ORDER BY p.product_id DESC
    LIMIT 8
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi lấy sản phẩm nổi bật", true);
    }

    res.json(results);
  });
});

// Lấy sản phẩm theo danh mục
router.get("/category/:slug", (req, res) => {
  const { slug } = req.params;

  const sql = `
    SELECT
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,

      COALESCE(SUM(pv.stock), 0) AS total_stock,

      ${imageSql("p.image_url", "b.slug")} AS image_url,

      c.category_name,
      c.slug AS category_slug,

      b.brand_name,
      b.slug AS brand_slug

    FROM products p
    JOIN categories c
      ON p.category_id = c.category_id
    LEFT JOIN brands b
      ON p.brand_id = b.brand_id
    LEFT JOIN product_variants pv
      ON p.product_id = pv.product_id

    WHERE c.slug = ? AND p.status = 1

    GROUP BY
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,
      p.image_url,
      c.category_name,
      c.slug,
      b.brand_name,
      b.slug

    ORDER BY p.product_id DESC
  `;

  db.query(sql, [slug], (err, results) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi lấy sản phẩm theo danh mục", true);
    }

    res.json(results);
  });
});

// Thêm sản phẩm
router.post("/", authenticate, requireAdmin, (req, res) => {
  const {
    category_id,
    brand_id,
    product_name,
    slug,
    sku,
    description,
    price,
    old_price,
    image_url,
  } = req.body;
  if (image_url && !resolveImage(image_url,"local")) return res.status(400).json({message:"Đường dẫn ảnh không hợp lệ."});

  const sql = `
    INSERT INTO products
    (
      category_id,
      brand_id,
      product_name,
      slug,
      sku,
      description,
      price,
      old_price,
      image_url
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(
    sql,
    [
      category_id,
      brand_id,
      product_name,
      optionalIdentifier(slug),
      optionalIdentifier(sku),
      description,
      price,
      old_price || null,
      image_url,
    ],
    (err) => {
      if (err) {
        if (err.code === "ER_DUP_ENTRY") return sendDuplicateProduct(res, err);
        return sendDatabaseError(res, "Lỗi thêm sản phẩm", true);
      }

      res.json({
        message: "Thêm sản phẩm thành công",
      });
    },
  );
});

// Upload ảnh sản phẩm
router.post("/upload", authenticate, requireAdmin, upload.single("image"), (req, res) => {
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
    image_url: req.file.filename,
    brand_slug: brandSlug,
  });
});

// Cập nhật sản phẩm
router.put("/:id", authenticate, requireAdmin, async (req, res) => {
  const { id } = req.params;

  const {
    category_id,
    brand_id,
    product_name,
    slug,
    sku,
    description,
    price,
    old_price,
    image_url,
  } = req.body;

  const sql = `
    UPDATE products
    SET
      category_id = ?,
      brand_id = ?,
      product_name = ?,
      slug = ?,
      sku = ?,
      description = ?,
      price = ?,
      old_price = ?,
      image_url = ?
    WHERE product_id = ?
  `;

  let connection;
  try {
    connection = await db.promise().getConnection();
    await connection.beginTransaction();
    const [[current]] = await connection.execute(
      "SELECT p.brand_id, p.image_url, b.slug FROM products p JOIN brands b ON b.brand_id=p.brand_id WHERE p.product_id=? FOR UPDATE",
      [id],
    );
    if (!current) {
      await connection.rollback();
      return res.status(404).json({ message: "Kh?ng t?m th?y s?n ph?m" });
    }
    const brandChanged = Number(current.brand_id) !== Number(brand_id);
    const kept = image_url === undefined || image_url === current.image_url || image_url === resolveImage(current.image_url,current.slug);
    if (!kept && image_url && !resolveImage(image_url,"local")) {
      await connection.rollback();
      return res.status(400).json({message:"Đường dẫn ảnh không hợp lệ."});
    }
    const nextImage = kept ? (brandChanged ? resolveImage(current.image_url,current.slug) : current.image_url) : image_url;
    if (brandChanged) await pinVariantImages(connection,id);
    await connection.execute(sql, [
      category_id, brand_id, product_name, optionalIdentifier(slug), optionalIdentifier(sku),
      description ?? null, price, old_price || null, nextImage ?? null, id,
    ]);
    await connection.commit();
    return res.json({ message: "C?p nh?t s?n ph?m th?nh c?ng" });
  } catch (err) {
    if (connection) await connection.rollback().catch(() => connection.destroy());
    if (err.code === "ER_DUP_ENTRY") return sendDuplicateProduct(res,err);
    return res.status(500).json({ message: "L?i c?p nh?t s?n ph?m" });
  } finally {
    connection?.release();
  }
});

// Xóa sản phẩm
// router.delete("/:id", (req, res) => {
//   const { id } = req.params;

//   const deleteVariantSql = `
//     DELETE FROM product_variants
//     WHERE product_id = ?
//   `;

//   const deleteProductSql = `
//     DELETE FROM products
//     WHERE product_id = ?
//   `;

//   db.query(deleteVariantSql, [id], (err) => {
//     if (err) {
//       return res.status(500).json({
//         message: "Lỗi xóa biến thể sản phẩm",
//         error: err,
//       });
//     }

//     db.query(deleteProductSql, [id], (err2) => {
//       if (err2) {
//         return res.status(500).json({
//           message: "Lỗi xóa sản phẩm",
//           error: err2,
//         });
//       }

//       res.json({
//         message: "Xóa sản phẩm thành công",
//       });
//     });
//   });
// });

router.patch("/:id/status", authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const sql = `
    UPDATE products
    SET status = ?
    WHERE product_id = ?
  `;

  db.query(sql, [status, id], (err) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi cập nhật trạng thái sản phẩm", true);
    }

    res.json({
      message: "Cập nhật trạng thái thành công",
    });
  });
});

// Tìm kiếm sản phẩm
router.get("/search/:keyword", (req, res) => {
  const keyword = `%${req.params.keyword}%`;

  const sql = `
    SELECT
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,

      COALESCE(SUM(pv.stock), 0) AS total_stock,

      ${imageSql("p.image_url", "b.slug")} AS image_url,

      c.category_name,
      c.slug AS category_slug,

      b.brand_name,
      b.slug AS brand_slug

    FROM products p
    LEFT JOIN brands b
      ON p.brand_id = b.brand_id
    LEFT JOIN categories c
      ON p.category_id = c.category_id
    LEFT JOIN product_variants pv
      ON p.product_id = pv.product_id

    WHERE
      p.status = 1
      AND (
        p.product_name LIKE ?
        OR p.sku LIKE ?
        OR b.brand_name LIKE ?
        OR c.category_name LIKE ?
      )

    GROUP BY
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,
      p.image_url,
      c.category_name,
      c.slug,
      b.brand_name,
      b.slug

    ORDER BY p.product_name ASC
  `;

  db.query(sql, [keyword, keyword, keyword, keyword], (err, results) => {
    if (err) {
      return sendDatabaseError(res, "Lỗi tìm kiếm sản phẩm", true);
    }

    res.json(results);
  });
});

// router.get("/slug/:slug", (req, res) => {
//   const { slug } = req.params;

//   const sql = `
//     SELECT p.*,
//            c.category_name,
//            b.brand_name
//     FROM products p
//     LEFT JOIN categories c ON p.category_id = c.category_id
//     LEFT JOIN brands b ON p.brand_id = b.brand_id
//     WHERE p.slug = ?
//   `;

//   db.query(sql, [slug], (err, results) => {
//     if (err) return res.status(500).json(err);

//     if (results.length === 0) {
//       return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
//     }

//     res.json(results[0]);
//   });
// });

// // Lấy chi tiết sản phẩm theo id
// router.get("/:id", (req, res) => {
//   const productId = req.params.id;

//   const sql = `
//     SELECT
//       p.product_id,
//       p.category_id,
//       p.brand_id,
//       p.product_name,
//       p.slug,
//       p.sku,
//       p.description,
//       p.price,
//       p.old_price,

//       COALESCE(SUM(pv.stock), 0) AS total_stock,

//       CONCAT(
//         '/uploads/products/',
//         b.slug,
//         '/',
//         p.image_url
//       ) AS image_url,

//       c.category_name,
//       c.slug AS category_slug,

//       b.brand_name,
//       b.slug AS brand_slug

//     FROM products p
//     LEFT JOIN categories c
//       ON p.category_id = c.category_id
//     LEFT JOIN brands b
//       ON p.brand_id = b.brand_id
//     LEFT JOIN product_variants pv
//       ON p.product_id = pv.product_id

//     WHERE p.product_id = ?

//     GROUP BY
//       p.product_id,
//       p.category_id,
//       p.brand_id,
//       p.product_name,
//       p.slug,
//       p.sku,
//       p.description,
//       p.price,
//       p.old_price,
//       p.image_url,
//       c.category_name,
//       c.slug,
//       b.brand_name,
//       b.slug
//   `;

//   db.query(sql, [productId], (err, results) => {
//     if (err) {
//       return res.status(500).json({
//         message: "Lỗi lấy chi tiết sản phẩm",
//         error: err,
//       });
//     }

//     if (results.length === 0) {
//       return res.status(404).json({
//         message: "Không tìm thấy sản phẩm",
//       });
//     }

//     const product = results[0];

//     const variantSql = `
//       SELECT
//         pv.variant_id,
//         pv.product_id,
//         pv.color,
//         pv.size,
//         pv.stock,

//         CONCAT(
//           '/uploads/products/',
//           b.slug,
//           '/',
//           pv.image_url
//         ) AS image_url,

//         pv.created_at
//       FROM product_variants pv
//       JOIN products p
//         ON pv.product_id = p.product_id
//       LEFT JOIN brands b
//         ON p.brand_id = b.brand_id
//       WHERE pv.product_id = ?
//       ORDER BY pv.color ASC, pv.size ASC
//     `;

//     db.query(variantSql, [productId], (err2, variantResults) => {
//       if (err2) {
//         return res.status(500).json({
//           message: "Lỗi lấy biến thể sản phẩm",
//           error: err2,
//         });
//       }

//       res.json({
//         ...product,
//         variants: variantResults,
//       });
//     });
//   });
// });

const getProductDetail = (whereSql, value, res, { includeTechnicalSpecs = false, publicOnly = true } = {}) => {
  const sql = `
    SELECT
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,

      COALESCE(SUM(pv.stock), 0) AS total_stock,

      ${imageSql("p.image_url", "b.slug")} AS image_url,

      c.category_name,
      c.slug AS category_slug,

      b.brand_name,
      b.slug AS brand_slug

    FROM products p
    LEFT JOIN categories c
      ON p.category_id = c.category_id
    LEFT JOIN brands b
      ON p.brand_id = b.brand_id
    LEFT JOIN product_variants pv
      ON p.product_id = pv.product_id ${publicOnly ? "AND pv.status = 1" : ""}

    WHERE ${whereSql}

    GROUP BY
      p.product_id,
      p.category_id,
      p.brand_id,
      p.product_name,
      p.slug,
      p.sku,
      p.description,
      p.price,
      p.old_price,
      p.image_url,
      c.category_name,
      c.slug,
      b.brand_name,
      b.slug
  `;

  db.query(sql, [value], (err, results) => {
    if (err) {
      return res.status(500).json({
        message: "Lỗi lấy chi tiết sản phẩm",
      });
    }

    if (results.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy sản phẩm",
      });
    }

    const product = results[0];

    const variantSql = `
      SELECT
        pv.variant_id,
        pv.product_id,
        pv.color,
        pv.size,
        pv.stock,

        ${imageSql("pv.image_url", "b.slug")} AS image_url,

        pv.created_at
      FROM product_variants pv
      JOIN products p
        ON pv.product_id = p.product_id
      LEFT JOIN brands b
        ON p.brand_id = b.brand_id
      WHERE pv.product_id = ? ${publicOnly ? "AND pv.status = 1" : ""}
      ORDER BY pv.color ASC, pv.size ASC
    `;

    db.query(variantSql, [product.product_id], async (err2, variantResults) => {
      if (err2) {
        return res.status(500).json({
          message: "Lỗi lấy biến thể sản phẩm",
        });
      }

      const response = {
        ...product,
        variants: variantResults,
      };
      if (includeTechnicalSpecs) {
        try {
          response.technical_specs = await loadPublicPaddleSpecs(db.promise(), product);
        } catch (error) {
          console.error("Không thể tải thông số kỹ thuật công khai:", error.code ?? error.name);
          response.technical_specs = null;
        }
      }
      if (includeTechnicalSpecs && product.category_slug === "vot-pickleball") {
        try {
          response.reference_radar = (await loadReferenceRadars(db.promise(), [product.product_id])).get(product.product_id) ?? null;
        } catch (error) {
          console.error("Không thể tải Radar tham khảo:", error.code ?? error.name);
          response.reference_radar = null;
        }
      }
      res.json(response);
    });
  });
};

// Lấy chi tiết sản phẩm theo slug
router.get("/slug/:slug", (req, res) => {
  getProductDetail("p.slug = ? AND p.status = 1", req.params.slug, res, { includeTechnicalSpecs: true });
});

router.get("/admin/:id", authenticate, requireAdmin, (req, res) => {
  getProductDetail("p.product_id = ?", req.params.id, res, { publicOnly: false });
});

router.get("/:id/related", async (req, res) => {
  const id = Number(req.params.id);
  if (!/^\d+$/.test(req.params.id) || !Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ message: "Mã sản phẩm không hợp lệ." });
  }

  try {
    const [items] = await db.promise().execute(`
      SELECT p.product_id, p.product_name, p.slug, p.price, p.old_price,
             b.brand_name, ${imageSql("p.image_url", "b.slug")} AS image_url,
             SUM(pv.stock) AS total_stock
      FROM products current_product
      JOIN products p ON p.category_id = current_product.category_id
        AND p.product_id <> current_product.product_id AND p.status = 1
      JOIN product_variants pv ON pv.product_id = p.product_id AND pv.status = 1
      LEFT JOIN brands b ON b.brand_id = p.brand_id
      WHERE current_product.product_id = ? AND current_product.status = 1
      GROUP BY p.product_id, p.product_name, p.slug, p.price, p.old_price,
               p.image_url, b.brand_name, b.slug, p.created_at, p.brand_id, current_product.brand_id
      HAVING SUM(pv.stock) > 0
      ORDER BY (p.brand_id IS NOT NULL AND p.brand_id <=> current_product.brand_id) DESC,
               p.created_at DESC, p.product_id DESC
      LIMIT 4
    `, [id]);
    return res.json(items);
  } catch {
    return res.status(500).json({ message: "Không thể tải sản phẩm liên quan." });
  }
});

// Lấy chi tiết sản phẩm theo id
router.get("/:id", (req, res) => {
  getProductDetail("p.product_id = ? AND p.status = 1", req.params.id, res);
});

module.exports = router;
