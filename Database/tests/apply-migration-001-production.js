const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const mysql = require('../../Backend/node_modules/mysql2/promise');
require('../../Backend/node_modules/dotenv').config({
  path: path.join(__dirname, '../../Backend/.env'),
  quiet: true,
});

// LEGACY/HISTORICAL Phase 3C replay only. Never target the current production schema.
const expectedDatabase = process.env.DB_NAME;
const legacyTargetPattern = /^luzzshop_legacy_phase3c_[a-z0-9_]+$/i;
const legacyConfirmation = 'REPLAY MIGRATION 001 ON LEGACY CLONE';
const migrationPath = path.join(__dirname, '../migrations/001_create_paddle_specs.up.sql');
const backupPath = 'D:\\Hoc\\DoAnTotNghiep\\backup\\LuzzShop\\luzzshop_2026-18-11_22-56-53.sql';
const expectedBackupHash = 'EAA71EC96F0FB6F4788F0AE01B6F28353E927179B308D775EF81FF3C73D6ADC5';
const oldTables = [
  'brands', 'carts', 'cart_items', 'categories', 'menus', 'news', 'orders',
  'order_details', 'payments', 'products', 'product_images', 'product_variants',
  'roles', 'users', 'wishlists',
];
const expectedTriggers = [
  'trg_paddle_specs_invalidate_before_update',
  'trg_paddle_spec_sources_invalidate_after_insert',
  'trg_paddle_spec_sources_invalidate_after_update',
  'trg_paddle_spec_sources_invalidate_after_delete',
];
const qid = value => `\`${value.replace(/`/g, '``')}\``;

function splitMigration(sql) {
  const statements = [];
  let delimiter = ';';
  let buffer = '';
  for (const line of sql.split(/\r?\n/)) {
    const directive = line.match(/^DELIMITER\s+(.+)$/i);
    if (directive) {
      delimiter = directive[1];
      continue;
    }
    buffer += `${line}\n`;
    if (buffer.trimEnd().endsWith(delimiter)) {
      statements.push(buffer.trim().slice(0, -delimiter.length).trim());
      buffer = '';
    }
  }
  if (buffer.trim()) throw new Error('Unterminated migration statement');
  return statements.filter(Boolean);
}

async function counts(connection) {
  const result = {};
  for (const table of oldTables) {
    const [[row]] = await connection.query(`SELECT COUNT(*) count FROM ${qid(table)}`);
    result[table] = Number(row.count);
  }
  return result;
}

async function run() {
  if (expectedDatabase === 'luzzshop') throw new Error('Safety stop: this legacy script is permanently blocked on production luzzshop');
  if (!legacyTargetPattern.test(expectedDatabase || '')) throw new Error('Safety stop: legacy target must match luzzshop_legacy_phase3c_*');
  if (process.env.ALLOW_LEGACY_PHASE3C_REPLAY !== legacyConfirmation) {
    throw new Error('Safety stop: explicit legacy replay confirmation is missing');
  }
  if (!fs.existsSync(backupPath)) throw new Error('Safety stop: verified backup file is missing');
  const backupHash = crypto.createHash('sha256').update(fs.readFileSync(backupPath)).digest('hex').toUpperCase();
  if (backupHash !== expectedBackupHash) throw new Error('Safety stop: backup SHA-256 changed');

  const statements = splitMigration(fs.readFileSync(migrationPath, 'utf8'));
  const statementKinds = statements.map(statement => {
    const match = statement.match(/CREATE\s+(TABLE|TRIGGER)\s+([A-Za-z0-9_]+)/i);
    return match ? `${match[1].toUpperCase()}:${match[2]}` : 'DISALLOWED';
  });
  const expectedKinds = [
    'TABLE:paddle_specs',
    'TABLE:paddle_spec_sources',
    'TRIGGER:trg_paddle_specs_invalidate_before_update',
    'TRIGGER:trg_paddle_spec_sources_invalidate_after_insert',
    'TRIGGER:trg_paddle_spec_sources_invalidate_after_update',
    'TRIGGER:trg_paddle_spec_sources_invalidate_after_delete',
  ];
  if (JSON.stringify(statementKinds) !== JSON.stringify(expectedKinds)) {
    throw new Error(`Safety stop: migration allowlist mismatch: ${JSON.stringify(statementKinds)}`);
  }

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: expectedDatabase,
    multipleStatements: false,
  });
  const report = {
    database: expectedDatabase,
    backupHash,
    migrationStatements: statementKinds,
    completedStatements: [],
    preflight: {},
    postflight: {},
  };

  try {
    const [[identity]] = await connection.query('SELECT DATABASE() database_name,VERSION() version,@@hostname hostname,@@port port');
    if (identity.database_name !== expectedDatabase || !identity.version.includes('11.5.2-MariaDB')) {
      throw new Error(`Safety stop: database identity mismatch ${JSON.stringify(identity)}`);
    }
    report.preflight.identity = identity;

    const [tablesBefore] = await connection.query(
      'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME'
    );
    if (tablesBefore.length !== 15 || tablesBefore.some(row => ['paddle_specs', 'paddle_spec_sources'].includes(row.TABLE_NAME))) {
      throw new Error('Safety stop: pre-migration table state mismatch');
    }
    const [triggersBefore] = await connection.query(
      `SELECT TRIGGER_NAME FROM information_schema.TRIGGERS
        WHERE TRIGGER_SCHEMA=DATABASE() AND TRIGGER_NAME IN (${expectedTriggers.map(() => '?').join(',')})`,
      expectedTriggers
    );
    if (triggersBefore.length !== 0) throw new Error('Safety stop: planned trigger already exists');
    report.preflight.oldRowCounts = await counts(connection);

    for (let index = 0; index < statements.length; index += 1) {
      try {
        await connection.query(statements[index]);
        report.completedStatements.push(statementKinds[index]);
      } catch (error) {
        error.message = `Statement ${index + 1} (${statementKinds[index]}) failed after ${report.completedStatements.length} completed: ${error.message}`;
        throw error;
      }
    }

    const [newTables] = await connection.query(
      "SELECT TABLE_NAME,ENGINE,TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('paddle_specs','paddle_spec_sources') ORDER BY TABLE_NAME"
    );
    const [triggers] = await connection.query(
      `SELECT TRIGGER_NAME,EVENT_MANIPULATION,ACTION_TIMING,EVENT_OBJECT_TABLE
         FROM information_schema.TRIGGERS
        WHERE TRIGGER_SCHEMA=DATABASE() AND TRIGGER_NAME IN (${expectedTriggers.map(() => '?').join(',')})
        ORDER BY TRIGGER_NAME`,
      expectedTriggers
    );
    const [constraints] = await connection.query(
      "SELECT TABLE_NAME,CONSTRAINT_NAME,CONSTRAINT_TYPE FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('paddle_specs','paddle_spec_sources') ORDER BY TABLE_NAME,CONSTRAINT_NAME"
    );
    const [indexes] = await connection.query(
      "SELECT TABLE_NAME,INDEX_NAME,NON_UNIQUE,GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) columns_list FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('paddle_specs','paddle_spec_sources') GROUP BY TABLE_NAME,INDEX_NAME,NON_UNIQUE ORDER BY TABLE_NAME,INDEX_NAME"
    );
    const [[newRows]] = await connection.query(
      'SELECT (SELECT COUNT(*) FROM paddle_specs) paddle_specs_rows,(SELECT COUNT(*) FROM paddle_spec_sources) paddle_spec_sources_rows'
    );
    const oldRowCountsAfter = await counts(connection);

    report.postflight = { newTables, triggers, constraints, indexes, newRows, oldRowCountsAfter };
    report.postflight.oldRowsUnchanged = JSON.stringify(oldRowCountsAfter) === JSON.stringify(report.preflight.oldRowCounts);
    report.success = newTables.length === 2
      && triggers.length === 4
      && Number(newRows.paddle_specs_rows) === 0
      && Number(newRows.paddle_spec_sources_rows) === 0
      && report.postflight.oldRowsUnchanged;
    if (!report.success) throw new Error('Postflight verification failed; inspect actual state without automatic rollback');
  } finally {
    await connection.end();
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  }
  if (!report.success) process.exitCode = 1;
}

run().catch(error => {
  console.error(JSON.stringify({ fatal: true, code: error.code, message: error.message }, null, 2));
  process.exitCode = 1;
});
