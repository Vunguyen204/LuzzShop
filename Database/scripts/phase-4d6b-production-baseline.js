/* Read-only production/clone inventory for the Phase 4D.6B deployment gate. */
const crypto = require("node:crypto");
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");

require("../../Backend/node_modules/dotenv").config({
  path: path.resolve(__dirname, "../../Backend/.env"),
  quiet: true,
});

const database = process.argv[2] || process.env.DB_NAME;
const allowClone = process.argv.includes("--allow-clone");
const safeClone = /^luzzshop_4d6b_restore_\d+_\d+$/.test(database || "");

if (database !== "luzzshop" && !(allowClone && safeClone)) {
  throw new Error("Safety stop: target must be luzzshop or an explicit Phase 4D.6B clone");
}

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const stable = (value) => JSON.stringify(value);

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database,
  });

  try {
    const [[identity]] = await connection.query(
      "SELECT DATABASE() current_database, VERSION() server_version, @@character_set_database character_set_database, @@collation_database collation_database",
    );
    const [tables] = await connection.query(
      "SELECT TABLE_NAME, ENGINE, TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",
      [database],
    );
    const counts = {};
    const checksums = {};
    const ddlSha256 = {};
    for (const table of tables) {
      const quoted = `\`${table.TABLE_NAME.replace(/`/g, "``")}\``;
      const [[count]] = await connection.query(`SELECT COUNT(*) count FROM ${quoted}`);
      const [[checksum]] = await connection.query(`CHECKSUM TABLE ${quoted}`);
      const [[ddl]] = await connection.query(`SHOW CREATE TABLE ${quoted}`);
      counts[table.TABLE_NAME] = Number(count.count);
      checksums[table.TABLE_NAME] = checksum.Checksum === null ? null : Number(checksum.Checksum);
      ddlSha256[table.TABLE_NAME] = sha256(ddl["Create Table"]);
    }

    const [constraints] = await connection.query(
      `SELECT TABLE_NAME, CONSTRAINT_NAME, CONSTRAINT_TYPE
         FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA=? ORDER BY TABLE_NAME, CONSTRAINT_NAME`,
      [database],
    );
    const [foreignKeys] = await connection.query(
      `SELECT TABLE_NAME, CONSTRAINT_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
         FROM information_schema.KEY_COLUMN_USAGE
        WHERE CONSTRAINT_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL
        ORDER BY TABLE_NAME, CONSTRAINT_NAME, ORDINAL_POSITION`,
      [database],
    );
    const [indexes] = await connection.query(
      `SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME, INDEX_TYPE
         FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX`,
      [database],
    );
    const [triggers] = await connection.query(
      `SELECT TRIGGER_NAME, EVENT_MANIPULATION, EVENT_OBJECT_TABLE, ACTION_TIMING, ACTION_STATEMENT
         FROM information_schema.TRIGGERS
        WHERE TRIGGER_SCHEMA=? ORDER BY TRIGGER_NAME`,
      [database],
    );
    const [[orderUserId]] = await connection.query(
      `SELECT COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
         FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='user_id'`,
      [database],
    );
    const [checkoutTokenRows] = await connection.query(
      `SELECT COLUMN_TYPE, IS_NULLABLE, COLUMN_KEY
         FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='checkout_token'`,
      [database],
    );
    const [specStatuses] = await connection.query(
      "SELECT verification_status status, COUNT(*) count FROM paddle_specs GROUP BY verification_status ORDER BY verification_status",
    );
    const [sourceStatuses] = await connection.query(
      "SELECT verification_status status, COUNT(*) count FROM paddle_spec_sources GROUP BY verification_status ORDER BY verification_status",
    );
    const [processes] = await connection.query(
      `SELECT COMMAND, COUNT(*) count
         FROM information_schema.PROCESSLIST
        WHERE ID<>CONNECTION_ID() AND DB=? GROUP BY COMMAND ORDER BY COMMAND`,
      [database],
    );
    const [[transactions]] = await connection.query(
      "SELECT COUNT(*) count FROM information_schema.INNODB_TRX",
    );

    const triggerSummary = triggers.map((item) => ({
      name: item.TRIGGER_NAME,
      event: item.EVENT_MANIPULATION,
      table: item.EVENT_OBJECT_TABLE,
      timing: item.ACTION_TIMING,
      actionSha256: sha256(item.ACTION_STATEMENT),
    }));

    process.stdout.write(`${JSON.stringify({
      readOnly: true,
      identity,
      tables,
      tableCount: tables.length,
      counts,
      checksums,
      ddlSha256,
      constraintsSha256: sha256(stable(constraints)),
      foreignKeysSha256: sha256(stable(foreignKeys)),
      indexesSha256: sha256(stable(indexes)),
      constraintCount: constraints.length,
      foreignKeyCount: foreignKeys.length,
      indexPartCount: indexes.length,
      triggers: triggerSummary,
      triggerCount: triggers.length,
      orderUserId,
      checkoutToken: checkoutTokenRows[0] || null,
      specStatuses,
      sourceStatuses,
      otherDatabaseConnections: processes,
      activeInnoDbTransactions: Number(transactions.count),
    }, null, 2)}\n`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(error.code || error.name, error.sqlMessage || error.message);
  process.exitCode = 1;
});
