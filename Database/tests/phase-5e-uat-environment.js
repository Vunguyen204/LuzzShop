/* Create or remove an isolated Phase 5E clone. Production is read-only. */
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");
require("../../Backend/node_modules/dotenv").config({
  path: path.join(__dirname, "../../Backend/.env"),
  quiet: true,
});

const mode = process.argv[2];
const requestedClone = process.argv[3];
const production = process.env.DB_NAME;
const generatedClone = `luzzshop_5e_uat_${process.pid}_${Date.now()}`;
const clone = mode === "cleanup" ? requestedClone : generatedClone;
const safeName = /^luzzshop_5e_uat_\d+_\d+$/;
const qid = (value) => `\`${String(value).replace(/`/g, "``")}\``;

if (production !== "luzzshop") throw new Error("Safety stop: DB_NAME must be exactly luzzshop");
if (!safeName.test(clone) || clone === production) throw new Error("Safety stop: invalid Phase 5E clone name");

const connect = (database) => mysql.createConnection({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database,
  multipleStatements: false,
});

async function inventory(connection, database) {
  const [tables] = await connection.query(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",
    [database],
  );
  const counts = {};
  for (const { TABLE_NAME: table } of tables) {
    const [[row]] = await connection.query(`SELECT COUNT(*) count FROM ${qid(database)}.${qid(table)}`);
    counts[table] = Number(row.count);
  }
  const [triggers] = await connection.query(
    "SELECT TRIGGER_NAME FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=? ORDER BY TRIGGER_NAME",
    [database],
  );
  return { tables: tables.map((row) => row.TABLE_NAME), counts, triggers: triggers.map((row) => row.TRIGGER_NAME) };
}

async function main() {
  const admin = await connect(production);
  let cloneCreated = false;
  try {
    const [[identity]] = await admin.query("SELECT DATABASE() current_database, VERSION() version");
    if (identity.current_database !== production) throw new Error("Production identity mismatch");

    if (mode === "cleanup") {
      const [[exists]] = await admin.query(
        "SELECT COUNT(*) count FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?",
        [clone],
      );
      if (Number(exists.count) !== 1) throw new Error("Safety stop: requested clone does not exist exactly once");
      await admin.query(`DROP DATABASE ${qid(clone)}`);
      const [[remaining]] = await admin.query(
        "SELECT COUNT(*) count FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?",
        [clone],
      );
      process.stdout.write(`${JSON.stringify({ mode, clone, removed: Number(remaining.count) === 0 })}\n`);
      return;
    }
    if (mode !== "setup") throw new Error("Usage: setup | cleanup <safe-clone-name>");

    const source = await inventory(admin, production);
    if (source.tables.length !== 17) throw new Error(`Expected 17 production tables, found ${source.tables.length}`);
    const [[schema]] = await admin.query(
      "SELECT DEFAULT_CHARACTER_SET_NAME charset_name, DEFAULT_COLLATION_NAME collation_name FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?",
      [production],
    );
    await admin.query(`CREATE DATABASE ${qid(clone)} CHARACTER SET ${schema.charset_name} COLLATE ${schema.collation_name}`);
    cloneCreated = true;

    const test = await connect(clone);
    try {
      const [[cloneIdentity]] = await test.query("SELECT DATABASE() current_database");
      if (cloneIdentity.current_database !== clone) throw new Error("Clone identity mismatch");
      await test.query("SET FOREIGN_KEY_CHECKS=0");
      for (const table of source.tables) {
        const [[ddlRow]] = await admin.query(`SHOW CREATE TABLE ${qid(production)}.${qid(table)}`);
        const ddl = ddlRow["Create Table"].replace(/^CREATE TABLE `[^`]+`/, `CREATE TABLE ${qid(table)}`);
        await test.query(ddl);
        await test.query(`INSERT INTO ${qid(table)} SELECT * FROM ${qid(production)}.${qid(table)}`);
      }
      await test.query("SET FOREIGN_KEY_CHECKS=1");

      for (const triggerName of source.triggers) {
        const [[triggerRow]] = await admin.query(`SHOW CREATE TRIGGER ${qid(production)}.${qid(triggerName)}`);
        const ddl = triggerRow["SQL Original Statement"]
          .replace(/^CREATE\s+DEFINER=`[^`]+`@`[^`]+`\s+/i, "CREATE ");
        await test.query(ddl);
      }

      const copied = await inventory(test, clone);
      if (JSON.stringify(copied.tables) !== JSON.stringify(source.tables)) throw new Error("Clone table inventory mismatch");
      if (JSON.stringify(copied.counts) !== JSON.stringify(source.counts)) throw new Error("Clone row-count mismatch");
      if (JSON.stringify(copied.triggers) !== JSON.stringify(source.triggers)) throw new Error("Clone trigger inventory mismatch");

      process.stdout.write(`${JSON.stringify({
        mode,
        production,
        clone,
        version: identity.version,
        tableCount: copied.tables.length,
        triggerCount: copied.triggers.length,
        rowCounts: copied.counts,
      })}\n`);
    } finally {
      await test.end();
    }
  } catch (error) {
    if (cloneCreated) await admin.query(`DROP DATABASE IF EXISTS ${qid(clone)}`).catch(() => {});
    throw error;
  } finally {
    await admin.end();
  }
}

main().catch((error) => {
  process.stderr.write(`${JSON.stringify({ fatal: true, code: error.code, message: error.message })}\n`);
  process.exitCode = 1;
});
