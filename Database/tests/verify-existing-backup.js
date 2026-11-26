const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const { spawn } = require('node:child_process');
const mysql = require('../../Backend/node_modules/mysql2/promise');
require('../../Backend/node_modules/dotenv').config({
  path: path.join(__dirname, '../../Backend/.env'),
  quiet: true,
});

const backupPath = 'D:\\Hoc\\DoAnTotNghiep\\backup\\LuzzShop\\luzzshop_2026-18-11_22-56-53.sql';
const mainSchema = process.env.DB_NAME;
const legacyReferencePattern = /^luzzshop_legacy_phase3b_reference_[a-z0-9_]+$/i;
const legacyConfirmation = 'VERIFY PHASE 3B BACKUP AGAINST LEGACY REFERENCE';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const cloneSchema = `luzzshop_backup_restore_test_${stamp}`;
const safeClone = /^luzzshop_backup_restore_test_\d{14}$/;
const qid = value => `\`${value.replace(/`/g, '``')}\``;

// LEGACY/HISTORICAL Phase 3B verifier. It assumes the old 15-table reference schema.
if (mainSchema === 'luzzshop') throw new Error('Safety stop: this legacy verifier is permanently blocked on production luzzshop');
if (!legacyReferencePattern.test(mainSchema || '')) throw new Error('Safety stop: legacy reference must match luzzshop_legacy_phase3b_reference_*');
if (process.env.ALLOW_LEGACY_PHASE3B_VERIFY !== legacyConfirmation) {
  throw new Error('Safety stop: explicit legacy verification confirmation is missing');
}
if (!safeClone.test(cloneSchema) || cloneSchema === mainSchema) throw new Error('Safety stop: unsafe clone name');
if (!fs.existsSync(backupPath)) throw new Error('Selected backup does not exist');

const sqlText = fs.readFileSync(backupPath, 'utf8');
if (/^\s*(CREATE\s+DATABASE|DROP\s+DATABASE|USE\s+)/im.test(sqlText)) {
  throw new Error('Safety stop: backup contains a database-context statement');
}

function runClient(args, stdinPath = null) {
  return new Promise((resolve, reject) => {
    const child = spawn('mariadb', args, {
      env: process.env,
      stdio: [stdinPath ? fs.openSync(stdinPath, 'r') : 'ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', code => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`mariadb restore exited ${code}: ${stderr.trim()}`));
    });
  });
}

async function rowsByTable(connection, schema, tables) {
  const result = {};
  for (const table of tables) {
    const [[row]] = await connection.query(`SELECT COUNT(*) count FROM ${qid(schema)}.${qid(table)}`);
    result[table] = Number(row.count);
  }
  return result;
}

async function signature(connection, schema, kind) {
  const queries = {
    columns: `SELECT TABLE_NAME,ORDINAL_POSITION,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,
                     COALESCE(COLUMN_DEFAULT,'<NULL>') COLUMN_DEFAULT,COLUMN_KEY,EXTRA,
                     COALESCE(CHARACTER_SET_NAME,'') CHARACTER_SET_NAME,
                     COALESCE(COLLATION_NAME,'') COLLATION_NAME
                FROM information_schema.COLUMNS
               WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,ORDINAL_POSITION`,
    constraints: `SELECT tc.TABLE_NAME,tc.CONSTRAINT_NAME,tc.CONSTRAINT_TYPE,
                         COALESCE(kcu.COLUMN_NAME,'') COLUMN_NAME,
                         COALESCE(kcu.REFERENCED_TABLE_NAME,'') REFERENCED_TABLE_NAME,
                         COALESCE(kcu.REFERENCED_COLUMN_NAME,'') REFERENCED_COLUMN_NAME
                    FROM information_schema.TABLE_CONSTRAINTS tc
               LEFT JOIN information_schema.KEY_COLUMN_USAGE kcu
                      ON kcu.CONSTRAINT_SCHEMA=tc.CONSTRAINT_SCHEMA
                     AND kcu.TABLE_NAME=tc.TABLE_NAME
                     AND kcu.CONSTRAINT_NAME=tc.CONSTRAINT_NAME
                   WHERE tc.CONSTRAINT_SCHEMA=?
                ORDER BY tc.TABLE_NAME,tc.CONSTRAINT_NAME,kcu.ORDINAL_POSITION`,
    indexes: `SELECT TABLE_NAME,INDEX_NAME,NON_UNIQUE,SEQ_IN_INDEX,COLUMN_NAME,INDEX_TYPE
                FROM information_schema.STATISTICS
               WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX`,
  };
  const [rows] = await connection.query(queries[kind], [schema]);
  return rows;
}

function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

async function run() {
  const credentialDir = fs.mkdtempSync(path.join(os.tmpdir(), 'luzzshop-cli-'));
  const optionFile = path.join(credentialDir, 'client.cnf');
  fs.writeFileSync(optionFile, [
    '[client]',
    `user=${process.env.DB_USER}`,
    `password=${process.env.DB_PASSWORD}`,
    '',
  ].join('\n'), { encoding: 'utf8', mode: 0o600 });
  const clientBaseArgs = [
    `--defaults-extra-file=${optionFile}`,
    '--protocol=TCP',
    '--host=127.0.0.1',
    '--port', process.env.DB_PORT || '3306',
    '--skip-ssl',
    '--default-character-set=utf8mb4',
  ];
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: false,
  });
  const stat = fs.statSync(backupPath);
  const report = {
    backupPath,
    backupBytes: stat.size,
    backupModified: stat.mtime.toISOString(),
    sha256: crypto.createHash('sha256').update(fs.readFileSync(backupPath)).digest('hex').toUpperCase(),
    mainSchema,
    cloneSchema,
    tests: [],
    cleanup: false,
    cliConnection: { host: '127.0.0.1', port: process.env.DB_PORT || '3306', protocol: 'TCP', tls: false },
  };
  try {
    const [[server]] = await connection.query('SELECT VERSION() version,@@character_set_server charset,@@collation_server collation');
    report.server = server;
    const [mainTablesRows] = await connection.query(
      'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE=\'BASE TABLE\' ORDER BY TABLE_NAME',
      [mainSchema]
    );
    const mainTables = mainTablesRows.map(row => row.TABLE_NAME);
    report.tests.push({ name: 'legacy reference has 15 tables', pass: mainTables.length === 15, detail: mainTables.length });

    const [newTables] = await connection.query(
      "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME IN ('paddle_specs','paddle_spec_sources')",
      [mainSchema]
    );
    report.tests.push({ name: 'paddle tables absent from main', pass: newTables.length === 0, detail: newTables });

    const createTableCount = (sqlText.match(/^CREATE TABLE /gm) || []).length;
    const insertCount = (sqlText.match(/^INSERT INTO /gm) || []).length;
    report.tests.push({ name: 'backup statically contains 15 table definitions', pass: createTableCount === 15, detail: createTableCount });
    report.tests.push({ name: 'backup statically contains data statements', pass: insertCount > 0, detail: insertCount });

    const cliIdentity = await runClient([
      ...clientBaseArgs,
      '--batch', '--skip-column-names',
      '--execute=SELECT DATABASE(), VERSION(), @@hostname, @@port;',
      mainSchema,
    ]);
    const identityParts = cliIdentity.stdout.trim().split(/\t/);
    report.tests.push({
      name: 'MariaDB CLI connects over local TCP without TLS',
      pass: identityParts[0] === mainSchema && identityParts[1]?.includes('11.5.2-MariaDB'),
      detail: cliIdentity.stdout.trim(),
    });

    const mainCountsBefore = await rowsByTable(connection, mainSchema, mainTables);
    const mainColumns = await signature(connection, mainSchema, 'columns');
    const mainConstraints = await signature(connection, mainSchema, 'constraints');
    const mainIndexes = await signature(connection, mainSchema, 'indexes');

    await connection.query(`CREATE DATABASE ${qid(cloneSchema)} CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_ai_ci`);
    const cloneConnection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: cloneSchema,
    });
    const [[identity]] = await cloneConnection.query('SELECT DATABASE() current_database');
    await cloneConnection.end();
    if (identity.current_database !== cloneSchema || identity.current_database === mainSchema) {
      throw new Error('Safety stop: clone identity mismatch');
    }
    report.tests.push({ name: 'clone identity verified before restore', pass: true, detail: identity.current_database });

    await runClient([...clientBaseArgs, cloneSchema], backupPath);

    const [cloneTablesRows] = await connection.query(
      'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE=\'BASE TABLE\' ORDER BY TABLE_NAME',
      [cloneSchema]
    );
    const cloneTables = cloneTablesRows.map(row => row.TABLE_NAME);
    report.tests.push({ name: 'restored table list matches main', pass: sameJson(cloneTables, mainTables), detail: cloneTables.length });

    const cloneCounts = await rowsByTable(connection, cloneSchema, cloneTables);
    report.tests.push({ name: 'restored row counts match main', pass: sameJson(cloneCounts, mainCountsBefore), detail: cloneCounts });
    report.tests.push({ name: 'column schema matches main', pass: sameJson(await signature(connection, cloneSchema, 'columns'), mainColumns) });
    report.tests.push({ name: 'constraints and foreign keys match main', pass: sameJson(await signature(connection, cloneSchema, 'constraints'), mainConstraints) });
    report.tests.push({ name: 'indexes match main', pass: sameJson(await signature(connection, cloneSchema, 'indexes'), mainIndexes) });

    const objectSql = `SELECT ROUTINE_TYPE object_type,ROUTINE_NAME object_name FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA=?
                       UNION ALL SELECT 'TRIGGER',TRIGGER_NAME FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=?
                       UNION ALL SELECT 'EVENT',EVENT_NAME FROM information_schema.EVENTS WHERE EVENT_SCHEMA=?
                       ORDER BY object_type,object_name`;
    const [mainObjects] = await connection.query(objectSql, [mainSchema, mainSchema, mainSchema]);
    const [cloneObjects] = await connection.query(objectSql, [cloneSchema, cloneSchema, cloneSchema]);
    report.tests.push({ name: 'triggers/routines/events match main', pass: sameJson(cloneObjects, mainObjects), detail: { main: mainObjects.length, clone: cloneObjects.length } });

    const mainCountsAfter = await rowsByTable(connection, mainSchema, mainTables);
    report.tests.push({ name: 'main row counts unchanged during restore test', pass: sameJson(mainCountsAfter, mainCountsBefore) });
  } finally {
    if (safeClone.test(cloneSchema)) {
      await connection.query(`DROP DATABASE IF EXISTS ${qid(cloneSchema)}`);
      report.cleanup = true;
    }
    await connection.end();
    fs.rmSync(credentialDir, { recursive: true, force: true });
    report.credentialFileRemoved = !fs.existsSync(optionFile);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  }
  if (report.tests.some(test => !test.pass)) process.exitCode = 1;
}

run().catch(error => {
  console.error(JSON.stringify({ fatal: true, code: error.code, message: error.message }, null, 2));
  process.exitCode = 1;
});
