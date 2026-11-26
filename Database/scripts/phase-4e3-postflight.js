/* Read-only postflight verification for production migration 004. */
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");
require("../../Backend/node_modules/dotenv").config({ path: path.resolve(__dirname, "../../Backend/.env"), quiet: true });

(async () => {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: "luzzshop",
  });
  try {
    const [[identity]] = await connection.query("SELECT DATABASE() current_database, VERSION() server_version");
    const [column] = await connection.query(`
      SELECT COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT,ORDINAL_POSITION
        FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='paddle_specs' AND COLUMN_NAME='average_weight_g'
    `);
    const [checks] = await connection.query(`
      SELECT CONSTRAINT_NAME,CHECK_CLAUSE
        FROM information_schema.CHECK_CONSTRAINTS
       WHERE CONSTRAINT_SCHEMA=DATABASE()
         AND CONSTRAINT_NAME IN ('chk_paddle_specs_average_weight','chk_paddle_specs_average_weight_range')
       ORDER BY CONSTRAINT_NAME
    `);
    const [triggers] = await connection.query(`
      SELECT TRIGGER_NAME,EVENT_MANIPULATION,ACTION_TIMING,EVENT_OBJECT_TABLE,
             ACTION_STATEMENT LIKE '%average_weight_g%' AS references_average_weight
        FROM information_schema.TRIGGERS
       WHERE TRIGGER_SCHEMA=DATABASE()
         AND EVENT_OBJECT_TABLE IN ('paddle_specs','paddle_spec_sources')
       ORDER BY TRIGGER_NAME
    `);
    const [[data]] = await connection.query(`
      SELECT COUNT(*) spec_rows,
             SUM(average_weight_g IS NOT NULL) average_populated_rows,
             SUM(verification_status='VERIFIED') verified_rows
        FROM paddle_specs
    `);
    const [[orders]] = await connection.query(`
      SELECT
        (SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='orders' AND COLUMN_NAME='user_id') user_id_nullable,
        (SELECT COLUMN_KEY FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='orders' AND COLUMN_NAME='checkout_token') checkout_token_key
    `);
    const pass = identity.current_database === "luzzshop"
      && /^11\.5\.2-MariaDB/.test(identity.server_version)
      && column.length === 1 && column[0].COLUMN_TYPE === "decimal(6,2)" && column[0].IS_NULLABLE === "YES"
      && checks.length === 2 && triggers.length === 4
      && Number(data.spec_rows) === 2 && Number(data.average_populated_rows) === 0
      && orders.user_id_nullable === "YES" && orders.checkout_token_key === "UNI";
    process.stdout.write(`${JSON.stringify({ readOnly: true, pass, identity, column, checks, triggers, data, orders }, null, 2)}\n`);
    if (!pass) process.exitCode = 1;
  } finally {
    await connection.end();
  }
})().catch((error) => { console.error(error.code || error.message); process.exitCode = 1; });
