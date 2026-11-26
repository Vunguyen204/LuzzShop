/*
 * Phase 4D.6A Guest Checkout rehearsal.
 * Production luzzshop is read-only; all mutations are isolated to a generated clone.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const mysql = require("../../Backend/node_modules/mysql2/promise");
require("../../Backend/node_modules/dotenv").config({
  path: path.join(__dirname, "../../Backend/.env"),
});

const mainSchema = process.env.DB_NAME;
const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
const testSchema = `luzzshop_guest_test_${stamp}`;
const safeName = /^luzzshop_guest_test_\d{14}$/;
const qid = (value) => `\`${value.replace(/`/g, "``")}\``;
const migration = (name) => fs.readFileSync(path.join(__dirname, "../migrations", name), "utf8");

if (mainSchema !== "luzzshop") throw new Error("Safety stop: DB_NAME must be exactly luzzshop");
if (!safeName.test(testSchema) || testSchema === mainSchema) throw new Error("Safety stop: unsafe clone name");

function splitSql(sql) {
  const statements = [];
  let delimiter = ";";
  let buffer = "";
  for (const line of sql.split(/\r?\n/)) {
    const directive = line.match(/^DELIMITER\s+(.+)$/i);
    if (directive) {
      delimiter = directive[1];
      continue;
    }
    buffer += `${line}\n`;
    if (buffer.trimEnd().endsWith(delimiter)) {
      statements.push(buffer.trim().slice(0, -delimiter.length).trim());
      buffer = "";
    }
  }
  if (buffer.trim()) throw new Error("Unterminated SQL statement");
  return statements.filter(Boolean);
}

async function runStatements(connection, sql) {
  for (const statement of splitSql(sql)) await connection.query(statement);
}

const add = (report, name, pass, detail) => report.tests.push({ name, pass: Boolean(pass), detail });

async function run() {
  const admin = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });
  const report = { production: mainSchema, clone: testSchema, tests: [], cleanup: false };
  let clone;

  try {
    const [[server]] = await admin.query("SELECT VERSION() AS version");
    report.server = server.version;
    const [tables] = await admin.query(
      "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",
      [mainSchema],
    );
    const productionCounts = {};
    for (const { TABLE_NAME: table } of tables) {
      const [[row]] = await admin.query(`SELECT COUNT(*) AS count FROM ${qid(mainSchema)}.${qid(table)}`);
      productionCounts[table] = Number(row.count);
    }

    await admin.query(`CREATE DATABASE ${qid(testSchema)} CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_ai_ci`);
    clone = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: testSchema,
    });
    const [[identity]] = await clone.query("SELECT DATABASE() AS current_database");
    add(report, "isolated clone identity", identity.current_database === testSchema, identity.current_database);

    await clone.query("SET FOREIGN_KEY_CHECKS=0");
    for (const { TABLE_NAME: table } of tables) {
      const [[ddl]] = await admin.query(`SHOW CREATE TABLE ${qid(mainSchema)}.${qid(table)}`);
      await clone.query(ddl["Create Table"].replace(/^CREATE TABLE `[^`]+`/, `CREATE TABLE ${qid(table)}`));
      await clone.query(`INSERT INTO ${qid(table)} SELECT * FROM ${qid(mainSchema)}.${qid(table)}`);
    }
    await clone.query("SET FOREIGN_KEY_CHECKS=1");
    add(report, "all production tables cloned", tables.length === 17, `${tables.length} tables`);

    // Production may already contain migration 003. Reconstruct its immediate
    // predecessor only inside the disposable clone so the UP/DOWN rehearsal
    // remains repeatable without mutating or depending on production history.
    const [[existingToken]] = await clone.query(
      "SELECT COUNT(*) count FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='checkout_token'",
      [testSchema],
    );
    if (Number(existingToken.count) === 1) {
      const [[fallbackUser]] = await clone.query("SELECT user_id FROM users ORDER BY user_id LIMIT 1");
      if (!fallbackUser) throw new Error("Cannot reconstruct pre-003 clone without a fixture user");
      await clone.query("UPDATE orders SET checkout_token=NULL,user_id=COALESCE(user_id,?)", [fallbackUser.user_id]);
      await runStatements(clone, migration("003_support_guest_checkout.down.sql"));
      add(report, "pre-003 state reconstructed on clone", true, "clone only");
    }

    await runStatements(clone, migration("002_separate_technical_radar_invalidation.up.sql"));
    await runStatements(clone, migration("003_support_guest_checkout.up.sql"));

    const [[column]] = await clone.query(
      "SELECT IS_NULLABLE,COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='user_id'",
      [testSchema],
    );
    const [[tokenColumn]] = await clone.query(
      "SELECT IS_NULLABLE,COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='checkout_token'",
      [testSchema],
    );
    const [[foreignKey]] = await clone.query(
      "SELECT REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='user_id' AND REFERENCED_TABLE_NAME IS NOT NULL",
      [testSchema],
    );
    add(report, "UP makes orders.user_id nullable", column.IS_NULLABLE === "YES" && column.COLUMN_TYPE === "int(11)", column);
    add(report, "UP adds nullable checkout token", tokenColumn.IS_NULLABLE === "YES" && tokenColumn.COLUMN_TYPE === "char(36)", tokenColumn);
    add(report, "UP preserves users foreign key", foreignKey.REFERENCED_TABLE_NAME === "users", foreignKey);

    const [[triggerCount]] = await clone.query(
      "SELECT COUNT(*) AS count FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=? AND EVENT_OBJECT_TABLE IN ('paddle_specs','paddle_spec_sources')",
      [testSchema],
    );
    add(report, "migration 002 and 003 coexist", Number(triggerCount.count) === 4, `${triggerCount.count} Paddle triggers`);

    const [[ordersBefore]] = await clone.query("SELECT COUNT(*) AS count FROM orders");
    add(report, "UP preserves existing orders", Number(ordersBefore.count) === productionCounts.orders, ordersBefore.count);

    await runStatements(clone, migration("003_support_guest_checkout.down.sql"));
    const [[afterSafeDown]] = await clone.query(
      "SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='user_id'",
      [testSchema],
    );
    add(report, "DOWN succeeds before v1 mutation", afterSafeDown.IS_NULLABLE === "NO", afterSafeDown);

    await runStatements(clone, migration("003_support_guest_checkout.up.sql"));
    const guestToken = crypto.randomUUID();
    const [guest] = await clone.query(
      `INSERT INTO orders
       (user_id,full_name,phone,total_amount,status,shipping_address,note,payment_method,checkout_token)
       VALUES (NULL,'Guest Clone','0900000000',100000,'Pending','Clone-only test address',NULL,'COD',?)`,
      [guestToken],
    );
    const [[guestRow]] = await clone.query(
      "SELECT user_id,full_name,phone,shipping_address,checkout_token FROM orders WHERE order_id=?",
      [guest.insertId],
    );
    add(report, "guest order stores independent shipping data", guestRow.user_id === null && guestRow.checkout_token === guestToken, guestRow);

    let downBlocked = false;
    try {
      await clone.query(splitSql(migration("003_support_guest_checkout.down.sql"))[0]);
    } catch (error) {
      downBlocked =
        error.code === "ER_CONSTRAINT_FAILED"
        || error.code === "ER_CHECK_CONSTRAINT_VIOLATED"
        || /chk_orders_003_down_safe/.test(error.sqlMessage || "");
      report.downBlockError = { code: error.code, message: error.sqlMessage };
    }
    add(report, "DOWN blocks after guest/idempotency mutation", downBlocked, report.downBlockError);
    const [[stillNullable]] = await clone.query(
      "SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='user_id'",
      [testSchema],
    );
    add(report, "blocked DOWN preserves guest schema and data", stillNullable.IS_NULLABLE === "YES", stillNullable);

    const productionCountsAfter = {};
    for (const { TABLE_NAME: table } of tables) {
      const [[row]] = await admin.query(`SELECT COUNT(*) AS count FROM ${qid(mainSchema)}.${qid(table)}`);
      productionCountsAfter[table] = Number(row.count);
    }
    add(report, "production row counts unchanged", JSON.stringify(productionCounts) === JSON.stringify(productionCountsAfter), "17 tables checked");
  } finally {
    if (clone) await clone.end();
    if (safeName.test(testSchema)) {
      await admin.query(`DROP DATABASE IF EXISTS ${qid(testSchema)}`);
      report.cleanup = true;
    }
    const [[exists]] = await admin.query(
      "SELECT COUNT(*) AS count FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?",
      [testSchema],
    );
    report.cloneExistsAfterCleanup = Number(exists.count) !== 0;
    await admin.end();
    console.log(JSON.stringify(report, null, 2));
  }

  if (report.tests.some((test) => !test.pass)) process.exitCode = 1;
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
