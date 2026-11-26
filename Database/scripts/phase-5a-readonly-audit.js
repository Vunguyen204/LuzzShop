/* Read-only Phase 5A quality snapshot. Never prints JWT or personal data. */
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");
const jwt = require("../../Backend/node_modules/jsonwebtoken");
require("../../Backend/node_modules/dotenv").config({ path: path.resolve(__dirname, "../../Backend/.env"), quiet: true });

(async () => {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: "luzzshop",
  });
  try {
    const [[admin]] = await db.query("SELECT user_id FROM users WHERE role_id=1 ORDER BY user_id LIMIT 1");
    const [[paddles]] = await db.query("SELECT COUNT(*) count FROM products p JOIN categories c ON c.category_id=p.category_id WHERE c.slug='vot-pickleball'");
    const token = jwt.sign({ id: admin.user_id }, process.env.JWT_SECRET, { expiresIn: "3m" });
    const items = [];
    for (const productId of [7, 18, 20, 21]) {
      const response = await fetch(`http://127.0.0.1:5000/api/admin/paddle-specs/${productId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error(`Detail ${productId} returned ${response.status}`);
      const detail = await response.json();
      items.push({
        product_id: productId,
        verification_status: detail.spec.verification_status,
        technical_completeness: detail.quality.technical_completeness,
        technical_evidence_coverage: detail.quality.technical_evidence_coverage,
        technical_verified: detail.quality.technical_verified,
        recommendation_eligible: detail.quality.recommendation_eligible,
        finder_ready: detail.quality.finder_ready,
        radar_status: detail.quality.radar_status,
        price: Number(detail.product.price),
        total_stock: Number(detail.product.total_stock),
      });
    }
    const pass = Number(paddles.count) === 17 && items.every((item) => item.verification_status === "VERIFIED"
      && item.technical_evidence_coverage === 100 && item.technical_verified
      && item.recommendation_eligible && item.finder_ready && item.radar_status === "UNSCORED");
    process.stdout.write(`${JSON.stringify({ readOnly: true, pass, paddleProductCount: Number(paddles.count), items }, null, 2)}\n`);
    if (!pass) process.exitCode = 1;
  } finally { await db.end(); }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
