/* Read-only connection/transaction inventory for the Phase 4E.3 write-freeze gate. */
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");
require("../../Backend/node_modules/dotenv").config({
  path: path.resolve(__dirname, "../../Backend/.env"),
  quiet: true,
});

(async () => {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: "luzzshop",
  });
  try {
    const [rows] = await connection.query(`
      SELECT p.ID, p.USER, p.HOST, p.DB, p.COMMAND, p.TIME, p.STATE,
             LEFT(p.INFO, 160) AS INFO,
             t.trx_id, t.trx_started, t.trx_state
        FROM information_schema.PROCESSLIST p
        LEFT JOIN information_schema.INNODB_TRX t ON t.trx_mysql_thread_id=p.ID
       WHERE p.ID<>CONNECTION_ID()
       ORDER BY p.ID
    `);
    process.stdout.write(`${JSON.stringify({ readOnly: true, sessions: rows }, null, 2)}\n`);
  } finally {
    await connection.end();
  }
})().catch((error) => {
  console.error(error.code || error.message);
  process.exitCode = 1;
});
