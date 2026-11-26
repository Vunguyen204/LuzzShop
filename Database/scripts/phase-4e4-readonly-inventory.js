/* Read-only Phase 4E.4 inventory. Does not print credentials. */
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");
require("../../Backend/node_modules/dotenv").config({ path: path.resolve(__dirname, "../../Backend/.env"), quiet: true });

const ids = [7, 10, 11, 13, 18, 20, 21, 24];
(async () => {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: "luzzshop",
  });
  try {
    const placeholders = ids.map(() => "?").join(",");
    const [products] = await db.query(`
      SELECT p.product_id,p.product_name,p.sku,p.price,p.status,b.brand_name,c.slug category_slug,
             COALESCE(SUM(CASE WHEN pv.status=1 THEN pv.stock ELSE 0 END),0) total_stock
        FROM products p JOIN brands b ON b.brand_id=p.brand_id
        JOIN categories c ON c.category_id=p.category_id
        LEFT JOIN product_variants pv ON pv.product_id=p.product_id
       WHERE p.product_id IN (${placeholders})
       GROUP BY p.product_id,p.product_name,p.sku,p.price,p.status,b.brand_name,c.slug
       ORDER BY p.product_id
    `, ids);
    const [specs] = await db.query(`SELECT * FROM paddle_specs WHERE product_id IN (${placeholders}) ORDER BY product_id`, ids);
    const [sources] = await db.query(`
      SELECT ps.product_id,pss.paddle_spec_source_id,pss.source_type,pss.source_title,pss.source_locator,
             pss.publisher,pss.published_at,pss.accessed_at,pss.supported_fields,pss.evidence_note,
             pss.is_primary,pss.verification_status
        FROM paddle_spec_sources pss JOIN paddle_specs ps ON ps.paddle_spec_id=pss.paddle_spec_id
       WHERE ps.product_id IN (${placeholders}) ORDER BY ps.product_id,pss.paddle_spec_source_id
    `, ids);
    const [variants] = await db.query(`SELECT variant_id,product_id,color,size,stock,status,image_url
      FROM product_variants WHERE product_id IN (${placeholders}) ORDER BY product_id,variant_id`, ids);
    process.stdout.write(`${JSON.stringify({ readOnly: true, products, specs, sources, variants }, null, 2)}\n`);
  } finally { await db.end(); }
})().catch((error) => { console.error(error.code || error.message); process.exitCode = 1; });
