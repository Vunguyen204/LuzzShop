/* Read-only production preflight. Performs SELECT/SHOW only and never prints credentials. */
const crypto = require("node:crypto");
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");

require("../../Backend/node_modules/dotenv").config({
  path: path.join(__dirname, "../../Backend/.env"),
  quiet: true,
});

const EXPECTED_SCHEMA = "luzzshop";
const PADDLE_TABLES = ["paddle_specs", "paddle_spec_sources"];
const TRIGGER_NAMES = [
  "trg_paddle_specs_invalidate_before_update",
  "trg_paddle_spec_sources_invalidate_after_insert",
  "trg_paddle_spec_sources_invalidate_after_update",
  "trg_paddle_spec_sources_invalidate_after_delete",
];

const sha256 = (value) => crypto.createHash("sha256").update(String(value)).digest("hex");

const classifyTriggerSet = (triggers) => {
  if (triggers.length !== 4 || TRIGGER_NAMES.some((name) => !triggers.some((item) => item.TRIGGER_NAME === name))) {
    return "UNKNOWN_OR_INCOMPLETE";
  }
  const specUpdate = triggers.find((item) => item.TRIGGER_NAME === TRIGGER_NAMES[0])?.ACTION_STATEMENT || "";
  const sourceInsert = triggers.find((item) => item.TRIGGER_NAME === TRIGGER_NAMES[1])?.ACTION_STATEMENT || "";
  const specLooksV1 = /OLD\.power_score/i.test(specUpdate) && /OLD\.rubric_version/i.test(specUpdate);
  const sourceLooksV1 = !/JSON_CONTAINS/i.test(sourceInsert);
  const specLooksV11 = !/OLD\.power_score/i.test(specUpdate) && /OLD\.static_weight_min_g/i.test(specUpdate);
  const sourceLooksV11 = /JSON_CONTAINS/i.test(sourceInsert) && /static_weight_min_g/i.test(sourceInsert);
  if (specLooksV1 && sourceLooksV1) return "MIGRATION_001";
  if (specLooksV11 && sourceLooksV11) return "MIGRATION_002";
  return "MIXED_OR_UNKNOWN";
};

async function main() {
  if (process.env.DB_NAME !== EXPECTED_SCHEMA) {
    throw new Error(`Safety stop: DB_NAME must be exactly ${EXPECTED_SCHEMA}`);
  }

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: EXPECTED_SCHEMA,
    multipleStatements: false,
  });

  try {
    const [[identity]] = await connection.query(
      "SELECT DATABASE() AS current_database, VERSION() AS server_version, @@character_set_database AS character_set_database, @@collation_database AS collation_database",
    );
    if (identity.current_database !== EXPECTED_SCHEMA) throw new Error("Safety stop: database identity mismatch");

    const [tables] = await connection.query(
      "SELECT TABLE_NAME, ENGINE, TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",
      [EXPECTED_SCHEMA],
    );
    const counts = {};
    for (const { TABLE_NAME: table } of tables) {
      const [[row]] = await connection.query(`SELECT COUNT(*) AS row_count FROM \`${table.replace(/`/g, "``")}\``);
      counts[table] = Number(row.row_count);
    }

    const [triggers] = await connection.query(
      "SELECT TRIGGER_NAME, EVENT_MANIPULATION, EVENT_OBJECT_TABLE, ACTION_TIMING, ACTION_STATEMENT FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=? AND EVENT_OBJECT_TABLE IN ('paddle_specs','paddle_spec_sources') ORDER BY TRIGGER_NAME",
      [EXPECTED_SCHEMA],
    );

    const tableDdlHashes = {};
    for (const table of PADDLE_TABLES) {
      const [[row]] = await connection.query(`SHOW CREATE TABLE \`${table}\``);
      tableDdlHashes[table] = sha256(row["Create Table"]);
    }

    const [specStatuses] = await connection.query(
      "SELECT verification_status, COUNT(*) AS row_count FROM paddle_specs GROUP BY verification_status ORDER BY verification_status",
    );
    const [sourceStatuses] = await connection.query(
      "SELECT verification_status, COUNT(*) AS row_count FROM paddle_spec_sources GROUP BY verification_status ORDER BY verification_status",
    );
    const [[routineCount]] = await connection.query(
      "SELECT COUNT(*) AS row_count FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA=?",
      [EXPECTED_SCHEMA],
    );
    const [[eventCount]] = await connection.query(
      "SELECT COUNT(*) AS row_count FROM information_schema.EVENTS WHERE EVENT_SCHEMA=?",
      [EXPECTED_SCHEMA],
    );

    const output = {
      readOnly: true,
      identity,
      tableCount: tables.length,
      allInnoDB: tables.every((table) => table.ENGINE === "InnoDB"),
      counts,
      paddleTableDdlSha256: tableDdlHashes,
      paddleTriggers: triggers.map((trigger) => ({
        name: trigger.TRIGGER_NAME,
        event: trigger.EVENT_MANIPULATION,
        table: trigger.EVENT_OBJECT_TABLE,
        timing: trigger.ACTION_TIMING,
        actionSha256: sha256(trigger.ACTION_STATEMENT),
      })),
      triggerPolicy: classifyTriggerSet(triggers),
      routineCount: Number(routineCount.row_count),
      eventCount: Number(eventCount.row_count),
      paddleSpecStatusCounts: specStatuses.map((row) => ({ status: row.verification_status, count: Number(row.row_count) })),
      paddleSourceStatusCounts: sourceStatuses.map((row) => ({ status: row.verification_status, count: Number(row.row_count) })),
    };
    process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  process.stderr.write(`${JSON.stringify({ readOnly: true, error: error.message, code: error.code || null })}\n`);
  process.exitCode = 1;
});
