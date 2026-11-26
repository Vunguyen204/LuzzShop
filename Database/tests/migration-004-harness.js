/* Phase 4E.2 rehearsal. Creates and drops only a generated disposable schema. */
const fs = require("node:fs");
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");
require("../../Backend/node_modules/dotenv").config({ path: path.join(__dirname, "../../Backend/.env"), quiet: true });

const schema = `luzzshop_weight_test_${process.pid}_${Date.now()}`;
if (!/^luzzshop_weight_test_\d+_\d+$/.test(schema)) throw new Error("Unsafe clone name");
const migration = (name) => fs.readFileSync(path.join(__dirname, "../migrations", name), "utf8");
const split = (sql) => {
  const statements = []; let delimiter = ";"; let buffer = "";
  for (const line of sql.split(/\r?\n/)) {
    const directive = line.match(/^DELIMITER\s+(.+)$/i);
    if (directive) { delimiter = directive[1]; continue; }
    buffer += `${line}\n`;
    if (buffer.trimEnd().endsWith(delimiter)) {
      statements.push(buffer.trim().slice(0, -delimiter.length).trim()); buffer = "";
    }
  }
  if (buffer.trim()) throw new Error("Unterminated migration");
  return statements.filter(Boolean);
};
const apply = async (connection, file) => {
  for (const statement of split(migration(file))) await connection.query(statement);
};
const checks = [];
const check = (name, condition, detail = "") => checks.push({ name, pass: Boolean(condition), detail });

(async () => {
  const admin = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
  });
  let db;
  try {
    await admin.query(`CREATE DATABASE \`${schema}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_ai_ci`);
    db = await mysql.createConnection({
      host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
      user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: schema,
    });
    await db.query("CREATE TABLE users (user_id INT PRIMARY KEY, full_name VARCHAR(255)) ENGINE=InnoDB");
    await db.query("CREATE TABLE products (product_id INT PRIMARY KEY) ENGINE=InnoDB");
    await db.query("CREATE TABLE orders (order_id INT PRIMARY KEY, user_id INT NOT NULL, payment_method VARCHAR(50)) ENGINE=InnoDB");
    await db.query("INSERT INTO users VALUES (1,'Migration tester')");
    await db.query("INSERT INTO products VALUES (1)");
    await apply(db, "001_create_paddle_specs.up.sql");
    await apply(db, "002_separate_technical_radar_invalidation.up.sql");
    await apply(db, "003_support_guest_checkout.up.sql");
    const [[guestColumn]] = await db.query("SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='user_id'", [schema]);
    check("Baseline includes migration 003", guestColumn.IS_NULLABLE === "YES", guestColumn.IS_NULLABLE);
    await db.query("INSERT INTO paddle_specs (product_id,static_weight_min_g,static_weight_max_g,verification_status,created_by_user_id) VALUES (1,220,230,'DRAFT',1)");
    const [[before]] = await db.query("SELECT COUNT(*) count FROM paddle_specs");

    await apply(db, "004_support_average_paddle_weight.up.sql");
    const [[column]] = await db.query("SELECT COUNT(*) count FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='paddle_specs' AND COLUMN_NAME='average_weight_g'", [schema]);
    check("UP adds nullable average_weight_g", Number(column.count) === 1);
    const [[preserved]] = await db.query("SELECT COUNT(*) count FROM paddle_specs");
    check("UP preserves rows", Number(before.count) === Number(preserved.count), preserved.count);
    await db.query("UPDATE paddle_specs SET average_weight_g=225,verification_status='VERIFIED',submitted_at=NOW(),reviewed_by_user_id=1,reviewed_at=NOW() WHERE product_id=1");
    let rejected = false;
    try { await db.query("UPDATE paddle_specs SET average_weight_g=240 WHERE product_id=1"); } catch (_error) { rejected = true; }
    check("CHECK rejects average outside range", rejected);
    await db.query("UPDATE paddle_specs SET average_weight_g=226 WHERE product_id=1");
    const [[invalidated]] = await db.query("SELECT verification_status FROM paddle_specs WHERE product_id=1");
    check("Average edit invalidates VERIFIED", invalidated.verification_status === "IN_REVIEW", invalidated.verification_status);
    await db.query("UPDATE paddle_specs SET verification_status='VERIFIED',reviewed_by_user_id=1,reviewed_at=NOW(),power_score=50 WHERE product_id=1");
    await db.query("UPDATE paddle_specs SET power_score=70 WHERE product_id=1");
    const [[radar]] = await db.query("SELECT verification_status FROM paddle_specs WHERE product_id=1");
    check("Radar-only edit preserves VERIFIED", radar.verification_status === "VERIFIED", radar.verification_status);
    const [[specRow]] = await db.query("SELECT paddle_spec_id FROM paddle_specs WHERE product_id=1");
    await db.query(`INSERT INTO paddle_spec_sources
      (paddle_spec_id,source_type,source_title,source_locator,source_fingerprint,accessed_at,supported_fields,created_by_user_id)
      VALUES (?,'MANUFACTURER','Average source','https://example.invalid/average',
              UNHEX(SHA2('average-source',256)),NOW(),JSON_ARRAY('average_weight_g'),1)`, [specRow.paddle_spec_id]);
    const [[sourceInvalidated]] = await db.query("SELECT verification_status FROM paddle_specs WHERE product_id=1");
    check("Average source mutation invalidates VERIFIED", sourceInvalidated.verification_status === "IN_REVIEW", sourceInvalidated.verification_status);

    let guarded = false;
    try { await apply(db, "004_support_average_paddle_weight.down.sql"); } catch (error) { guarded = /Rollback 004 refused/.test(error.message); }
    check("DOWN refuses populated average data", guarded);
    const [[stillThere]] = await db.query("SELECT average_weight_g FROM paddle_specs WHERE product_id=1");
    check("Guarded DOWN preserves column and value", Number(stillThere.average_weight_g) === 226, stillThere.average_weight_g);

    await db.query("UPDATE paddle_specs SET average_weight_g=NULL WHERE product_id=1");
    await apply(db, "004_support_average_paddle_weight.down.sql");
    const [[removed]] = await db.query("SELECT COUNT(*) count FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='paddle_specs' AND COLUMN_NAME='average_weight_g'", [schema]);
    check("DOWN removes empty column", Number(removed.count) === 0);
    const [[triggers]] = await db.query("SELECT COUNT(*) count FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=? AND EVENT_OBJECT_TABLE IN ('paddle_specs','paddle_spec_sources')", [schema]);
    check("DOWN restores four v1.1 triggers", Number(triggers.count) === 4, triggers.count);

    const failed = checks.filter((item) => !item.pass);
    console.log(JSON.stringify({ schema, tests: checks, pass: checks.length - failed.length, fail: failed.length }, null, 2));
    if (failed.length) process.exitCode = 1;
  } finally {
    if (db) await db.end();
    if (/^luzzshop_weight_test_\d+_\d+$/.test(schema)) await admin.query(`DROP DATABASE IF EXISTS \`${schema}\``);
    await admin.end();
  }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
