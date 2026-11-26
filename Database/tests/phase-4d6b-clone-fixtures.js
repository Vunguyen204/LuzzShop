/* Rotate clone-only UAT account passwords without touching production. */
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");
const bcrypt = require("../../Backend/node_modules/bcryptjs");

require("../../Backend/node_modules/dotenv").config({
  path: path.resolve(__dirname, "../../Backend/.env"),
  quiet: true,
});

const clone = process.argv[2];
const password = process.env.PADDLE_UAT_FIXTURE_PASSWORD;
if (!/^luzzshop_4d6b_restore_\d+_\d+$/.test(clone || "") || clone === "luzzshop") {
  throw new Error("Safety stop: invalid Phase 4D.6B clone name");
}
if (!password) throw new Error("Safety stop: clone fixture password is required");

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: clone,
  });
  try {
    const hash = await bcrypt.hash(password, 10);
    const [result] = await connection.query(
      "UPDATE users SET password=? WHERE email IN ('uat.admin@luzzshop.test','uat.user@luzzshop.test')",
      [hash],
    );
    if (result.affectedRows !== 2) throw new Error(`Expected two clone fixture accounts, updated ${result.affectedRows}`);
    process.stdout.write(`${JSON.stringify({ clone, fixtureAccountsUpdated: 2 })}\n`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(error.code || error.name, error.sqlMessage || error.message);
  process.exitCode = 1;
});
