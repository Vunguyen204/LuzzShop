/*
 * Read-only diagnostics for a Phase 4D.5/4D.6A UAT clone.
 * This script deliberately refuses the production database.
 */
const path = require("path");

require("../../Backend/node_modules/dotenv").config({
  path: path.resolve(__dirname, "../../Backend/.env"),
});

const cloneName = process.argv[2];

if (!/^luzzshop_4d5_uat_[a-zA-Z0-9_]+$/.test(cloneName || "")) {
  console.error("Refusing to run: provide an explicit Phase 4D.5 UAT clone name.");
  process.exit(1);
}

if (cloneName.toLowerCase() === "luzzshop") {
  console.error("Refusing to run against production luzzshop.");
  process.exit(1);
}

process.env.DB_NAME = cloneName;
const db = require("../../Backend/config/db").promise();

async function main() {
  const [variant] = await db.query(
    "SELECT variant_id, product_id, stock FROM product_variants WHERE variant_id = ?",
    [8],
  );
  const [columns] = await db.query(
    `SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
       FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ?
        AND TABLE_NAME IN ('orders', 'order_details', 'product_variants')
      ORDER BY TABLE_NAME, ORDINAL_POSITION`,
    [cloneName],
  );
  const [constraints] = await db.query(
    `SELECT TABLE_NAME, CONSTRAINT_NAME, CONSTRAINT_TYPE
       FROM information_schema.TABLE_CONSTRAINTS
      WHERE TABLE_SCHEMA = ?
        AND TABLE_NAME IN ('orders', 'order_details', 'product_variants')
      ORDER BY TABLE_NAME, CONSTRAINT_NAME`,
    [cloneName],
  );
  const [recentOrders] = await db.query(
    `SELECT o.order_id, o.user_id, o.total_amount, o.status, o.payment_method,
            COUNT(od.order_detail_id) AS detail_count
       FROM orders o
       LEFT JOIN order_details od ON od.order_id = o.order_id
      GROUP BY o.order_id
      ORDER BY o.order_id DESC
      LIMIT 3`,
  );
  const [recentPayments] = await db.query(
    "SELECT * FROM payments ORDER BY payment_id DESC LIMIT 3",
  );

  console.log(
    JSON.stringify(
      { cloneName, variant, columns, constraints, recentOrders, recentPayments },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error.code || error.name, error.sqlMessage || error.message);
    process.exitCode = 1;
  })
  .finally(async () => db.end());
