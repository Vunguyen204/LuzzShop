const { imageSql } = require("../services/productImage");
const db = require("../config/db").promise();

const listActiveProducts = async (executor = db) => {
  const [rows] = await executor.query(`
    SELECT p.product_id,p.product_name,p.slug,p.sku,p.price,p.status,
           ${imageSql("p.image_url", "b.slug")} image_url,
           b.brand_name,b.slug brand_slug,c.category_name,c.slug category_slug,
           COALESCE(SUM(CASE WHEN pv.status=1 THEN GREATEST(pv.stock,0) ELSE 0 END),0) total_stock
      FROM products p
 LEFT JOIN brands b ON b.brand_id=p.brand_id
 LEFT JOIN categories c ON c.category_id=p.category_id
 LEFT JOIN product_variants pv ON pv.product_id=p.product_id
     WHERE p.status=1
  GROUP BY p.product_id,p.product_name,p.slug,p.sku,p.price,p.status,p.image_url,
           b.brand_name,b.slug,c.category_name,c.slug
  ORDER BY p.product_name,p.product_id`);
  return rows.map((row) => ({ ...row, product_id: Number(row.product_id), price: Number(row.price), total_stock: Number(row.total_stock) }));
};

module.exports = { listActiveProducts };
