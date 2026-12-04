const { imageSql } = require("./productImage");
const { parseCatalogQuery } = require("./catalogQuery");

function buildBestSellersQuery(query) {
  const { filters, invalid } = parseCatalogQuery(query);
  if (invalid || Object.keys(query).some((key) => key !== "category") ||
      (query.category !== undefined && query.category.includes(","))) return null;
  const category = filters.category?.[0];
  const sql = `
    WITH RECURSIVE category_scope AS (
      SELECT category_id FROM categories WHERE slug = ? AND status = 1
      UNION DISTINCT
      SELECT c.category_id FROM categories c
      JOIN category_scope parent ON parent.category_id = c.parent_id
      WHERE c.status = 1
    ), sales AS (
      SELECT d.product_id, SUM(d.quantity) AS sold_quantity
      FROM order_details d JOIN orders o ON o.order_id = d.order_id
      WHERE o.status = 'Completed'
      GROUP BY d.product_id
      HAVING SUM(d.quantity) > 0
    ), available AS (
      SELECT product_id, COUNT(*) AS total_variant,
        SUM(CASE WHEN status = 1 AND stock > 0 THEN stock ELSE 0 END) AS total_stock
      FROM product_variants GROUP BY product_id
    ), eligible AS (
      SELECT p.product_id, p.created_at, a.total_variant, a.total_stock, s.sold_quantity
      FROM products p JOIN available a ON a.product_id = p.product_id
      LEFT JOIN sales s ON s.product_id = p.product_id
      WHERE p.status = 1 AND a.total_stock > 0
        AND (? IS NULL OR p.category_id IN (SELECT category_id FROM category_scope))
    ), selected AS (
      SELECT * FROM eligible
      WHERE sold_quantity IS NOT NULL OR NOT EXISTS (
        SELECT 1 FROM eligible WHERE sold_quantity IS NOT NULL
      )
      ORDER BY sold_quantity DESC, created_at DESC, product_id DESC
      LIMIT 8
    )
    SELECT p.product_id, p.product_name, p.slug, p.sku, p.price, p.old_price, b.brand_name,
      s.total_variant, s.total_stock, s.sold_quantity IS NULL AS is_fallback,
      ${imageSql("p.image_url", "b.slug")} AS image_url
    FROM selected s JOIN products p ON p.product_id = s.product_id
    LEFT JOIN brands b ON b.brand_id = p.brand_id
    ORDER BY s.sold_quantity DESC, s.created_at DESC, s.product_id DESC
  `;
  return { sql, params: [category ?? null, category ?? null] };
}

module.exports = { buildBestSellersQuery };
