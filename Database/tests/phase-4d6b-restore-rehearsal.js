/* Restore the approved production backup into a disposable clone and apply 002 + 003. */
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { spawn, execFileSync } = require("node:child_process");
const mysql = require("../../Backend/node_modules/mysql2/promise");
const bcrypt = require("../../Backend/node_modules/bcryptjs");

require("../../Backend/node_modules/dotenv").config({
  path: path.resolve(__dirname, "../../Backend/.env"),
  quiet: true,
});

const mode = process.argv[2];
const input = process.argv[3];
const production = process.env.DB_NAME;
const clone = mode === "cleanup"
  ? input
  : `luzzshop_4d6b_restore_${process.pid}_${Date.now()}`;
const safeClone = /^luzzshop_4d6b_restore_\d+_\d+$/;
const backupRoot = path.resolve("D:/Hoc/DoAnTotNghiep/backup/LuzzShop");
const isPhase4E3 = mode === "setup-4e3";
const backupPath = (mode === "setup" || isPhase4E3) ? path.resolve(input || "") : null;
const mariadbExe = "C:/Program Files/MariaDB 11.5/bin/mariadb.exe";
const fixturePassword = process.env.PADDLE_UAT_FIXTURE_PASSWORD;
const qid = (value) => `\`${String(value).replace(/`/g, "``")}\``;

if (production !== "luzzshop") throw new Error("Safety stop: DB_NAME must be exactly luzzshop");
if (!safeClone.test(clone) || clone === production) throw new Error("Safety stop: invalid clone name");
if (mode === "setup" || isPhase4E3) {
  if (!backupPath.startsWith(`${backupRoot}${path.sep}`) || !backupPath.endsWith(".sql")) {
    throw new Error("Safety stop: backup must be a .sql file in the approved LuzzShop backup directory");
  }
  if (!fs.existsSync(backupPath)) throw new Error("Safety stop: backup file does not exist");
  if (!fs.existsSync(mariadbExe)) throw new Error("Safety stop: MariaDB CLI missing");
  if (!isPhase4E3 && !fixturePassword) throw new Error("Safety stop: PADDLE_UAT_FIXTURE_PASSWORD is required for clone fixtures");
}

const splitMigration = (sql) => {
  const statements = [];
  let delimiter = ";";
  let buffer = "";
  for (const line of sql.split(/\r?\n/)) {
    const directive = line.match(/^DELIMITER\s+(.+)$/i);
    if (directive) { delimiter = directive[1]; continue; }
    buffer += `${line}\n`;
    if (buffer.trimEnd().endsWith(delimiter)) {
      statements.push(buffer.trim().slice(0, -delimiter.length).trim());
      buffer = "";
    }
  }
  if (buffer.trim()) throw new Error("Unterminated migration statement");
  return statements.filter(Boolean);
};

const runRestore = (optionFile, restoreSqlPath) => new Promise((resolve, reject) => {
  const inputFd = fs.openSync(restoreSqlPath, "r");
  const child = spawn(mariadbExe, [
    `--defaults-extra-file=${optionFile}`,
    "--host=127.0.0.1", "--port=3306", "--protocol=TCP", "--skip-ssl",
    "--default-character-set=utf8mb4", clone,
  ], { stdio: [inputFd, "pipe", "pipe"], windowsHide: true });
  let stderr = "";
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  child.on("error", reject);
  child.on("close", (code) => {
    fs.closeSync(inputFd);
    if (code === 0) resolve();
    else reject(new Error(`Restore exited ${code}: ${stderr.trim()}`));
  });
});

async function inventory(connection, schema) {
  const [tableRows] = await connection.query(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",
    [schema],
  );
  const tables = tableRows.map((row) => row.TABLE_NAME);
  const counts = {};
  const checksums = {};
  const ddl = {};
  for (const table of tables) {
    const [[count]] = await connection.query(`SELECT COUNT(*) count FROM ${qid(schema)}.${qid(table)}`);
    const [[checksum]] = await connection.query(`CHECKSUM TABLE ${qid(schema)}.${qid(table)}`);
    const [[create]] = await connection.query(`SHOW CREATE TABLE ${qid(schema)}.${qid(table)}`);
    counts[table] = Number(count.count);
    checksums[table] = checksum.Checksum === null ? null : Number(checksum.Checksum);
    ddl[table] = create["Create Table"]
      .replace(new RegExp(`AUTO_INCREMENT=\\d+\\s*`, "g"), "")
      .replaceAll(`\`${schema}\`.`, "");
  }
  const signature = async (sql) => (await connection.query(sql, [schema]))[0];
  const constraints = await signature(
    "SELECT TABLE_NAME,CONSTRAINT_NAME,CONSTRAINT_TYPE FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=? ORDER BY TABLE_NAME,CONSTRAINT_NAME",
  );
  const foreignKeys = await signature(
    "SELECT TABLE_NAME,CONSTRAINT_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION",
  );
  const indexes = await signature(
    "SELECT TABLE_NAME,INDEX_NAME,NON_UNIQUE,SEQ_IN_INDEX,COLUMN_NAME,INDEX_TYPE FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX",
  );
  const triggers = await signature(
    "SELECT TRIGGER_NAME,EVENT_MANIPULATION,EVENT_OBJECT_TABLE,ACTION_TIMING,ACTION_STATEMENT,SQL_MODE,CHARACTER_SET_CLIENT,COLLATION_CONNECTION,DATABASE_COLLATION FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=? ORDER BY TRIGGER_NAME",
  );
  return { tables, counts, checksums, ddl, constraints, foreignKeys, indexes, triggers };
}

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

const makeRestoreOnlyCopy = (directory) => {
  const original = fs.readFileSync(backupPath, "utf8");
  const token = "/*!50017 DEFINER=`root`@`localhost`*/ ";
  const expectedTriggers = [
    "trg_paddle_spec_sources_invalidate_after_insert",
    "trg_paddle_spec_sources_invalidate_after_update",
    "trg_paddle_spec_sources_invalidate_after_delete",
    "trg_paddle_specs_invalidate_before_update",
  ];
  const offsets = [];
  let cursor = 0;
  while ((cursor = original.indexOf(token, cursor)) !== -1) {
    offsets.push(cursor);
    cursor += token.length;
  }
  if (offsets.length !== 4) throw new Error(`Expected exactly four approved DEFINER tokens, found ${offsets.length}`);
  for (let index = 0; index < offsets.length; index += 1) {
    const nearby = original.slice(offsets[index], offsets[index] + 220);
    if (!nearby.includes(expectedTriggers[index])) {
      throw new Error(`DEFINER token ${index + 1} is not attached to the expected trigger`);
    }
  }
  const sanitized = original.split(token).join("");
  if (sanitized.includes("DEFINER=") || sanitized.includes("CREATE DATABASE") || /^USE\s+/im.test(sanitized)) {
    throw new Error("Restore-only SQL still contains a DEFINER or database-context statement");
  }
  if (sanitized.length !== original.length - (token.length * 4)) {
    throw new Error("Restore-only diff is larger than the four approved DEFINER tokens");
  }
  const restoreSqlPath = path.join(directory, "restore-only.sql");
  fs.writeFileSync(restoreSqlPath, sanitized, { encoding: "utf8", mode: 0o600, flag: "wx" });
  return {
    restoreSqlPath,
    removedDefiners: offsets.length,
    originalBytes: Buffer.byteLength(original),
    restoreOnlyBytes: Buffer.byteLength(sanitized),
    originalSha256: crypto.createHash("sha256").update(Buffer.from(original)).digest("hex").toUpperCase(),
    restoreOnlySha256: crypto.createHash("sha256").update(Buffer.from(sanitized)).digest("hex").toUpperCase(),
    diffAuditPassed: original.split(token).join("") === sanitized,
  };
};

async function verifyLegacyTriggerBehavior(connection) {
  const [[spec]] = await connection.query("SELECT paddle_spec_id FROM paddle_specs ORDER BY paddle_spec_id LIMIT 1");
  const [[source]] = await connection.query("SELECT paddle_spec_source_id,paddle_spec_id FROM paddle_spec_sources ORDER BY paddle_spec_source_id LIMIT 1");
  if (!spec || !source) throw new Error("Need an existing spec and source for trigger behavior verification");
  const results = {};
  const setVerified = async (specId) => connection.query(
    "UPDATE paddle_specs SET verification_status='VERIFIED',submitted_at=COALESCE(submitted_at,NOW()),reviewed_by_user_id=1,reviewed_at=NOW(),data_completeness=80 WHERE paddle_spec_id=?",
    [specId],
  );
  const status = async (specId) => {
    const [[row]] = await connection.query("SELECT verification_status FROM paddle_specs WHERE paddle_spec_id=?", [specId]);
    return row.verification_status;
  };
  await connection.beginTransaction();
  try {
    await setVerified(spec.paddle_spec_id);
    await connection.query("UPDATE paddle_specs SET power_score=70 WHERE paddle_spec_id=?", [spec.paddle_spec_id]);
    results.specUpdate = (await status(spec.paddle_spec_id)) === "IN_REVIEW";

    await setVerified(spec.paddle_spec_id);
    const [inserted] = await connection.query(
      "INSERT INTO paddle_spec_sources (paddle_spec_id,source_type,source_title,source_locator,source_fingerprint,accessed_at,supported_fields,verification_status) VALUES (?,'INTERNAL_REVIEW','Clone trigger test','clone-only://trigger-test',UNHEX(SHA2('clone-trigger-test',256)),NOW(),JSON_ARRAY('power_score'),'PENDING')",
      [spec.paddle_spec_id],
    );
    results.sourceInsert = (await status(spec.paddle_spec_id)) === "IN_REVIEW";

    await setVerified(source.paddle_spec_id);
    await connection.query("UPDATE paddle_spec_sources SET source_title=CONCAT(source_title,' clone') WHERE paddle_spec_source_id=?", [source.paddle_spec_source_id]);
    results.sourceUpdate = (await status(source.paddle_spec_id)) === "IN_REVIEW";

    await setVerified(source.paddle_spec_id);
    await connection.query("DELETE FROM paddle_spec_sources WHERE paddle_spec_source_id=?", [source.paddle_spec_source_id]);
    results.sourceDelete = (await status(source.paddle_spec_id)) === "IN_REVIEW";
    await connection.rollback();
  } catch (error) {
    await connection.rollback();
    throw error;
  }
  if (Object.values(results).some((value) => !value)) throw new Error(`Legacy trigger behavior failed: ${JSON.stringify(results)}`);
  return results;
}

const removeCredentialDirectory = (directory) => {
  if (!directory) return;
  let lastError;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      fs.rmSync(directory, { recursive: true, force: true });
      return;
    } catch (error) {
      lastError = error;
      if (process.platform === "win32") {
        try { execFileSync("icacls.exe", [directory, "/inheritance:e", "/T", "/C"], { stdio: "ignore", windowsHide: true }); } catch {}
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
    }
  }
  throw lastError;
};

async function main() {
  const restoreAccount = `luzzshop_restore_${process.pid}`;
  const restoreHost = "127.0.0.1";
  let credentialDir;
  let optionFile;
  let restoreAccountCreated = false;
  const admin = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: false,
  });
  try {
    if (mode === "cleanup") {
      await admin.query(`DROP DATABASE IF EXISTS ${qid(clone)}`);
      const clonePid = clone.split("_")[3];
      await admin.query(`DROP USER IF EXISTS 'luzzshop_restore_${clonePid}'@'127.0.0.1'`);
      const [[remaining]] = await admin.query(
        "SELECT COUNT(*) count FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?",
        [clone],
      );
      process.stdout.write(`${JSON.stringify({ mode, clone, removed: Number(remaining.count) === 0 })}\n`);
      return;
    }
    if (mode !== "setup" && !isPhase4E3) throw new Error("Usage: setup <backup.sql> | setup-4e3 <backup.sql> | cleanup <clone>");

    const before = await inventory(admin, production);
    if (before.tables.length !== 17) throw new Error(`Expected 17 production tables, found ${before.tables.length}`);
    const backupSha256 = crypto.createHash("sha256").update(fs.readFileSync(backupPath)).digest("hex").toUpperCase();
    await admin.query(`CREATE DATABASE ${qid(clone)} CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_ai_ci`);
    try {
      const restorePassword = `${crypto.randomBytes(24).toString("base64url")}!Aa9`;
      await admin.query(`CREATE USER '${restoreAccount}'@'${restoreHost}' IDENTIFIED BY ?`, [restorePassword]);
      restoreAccountCreated = true;
      await admin.query(`GRANT ALL PRIVILEGES ON ${qid(clone)}.* TO '${restoreAccount}'@'${restoreHost}'`);
      credentialDir = fs.mkdtempSync(path.join(os.tmpdir(), "luzzshop-4d6b-restore-"));
      if (process.platform === "win32") {
        const windowsPrincipal = execFileSync("whoami.exe", [], { encoding: "utf8", windowsHide: true }).trim();
        execFileSync("icacls.exe", [
          credentialDir,
          "/inheritance:r",
          "/grant:r",
          `${windowsPrincipal}:(OI)(CI)(F)`,
        ], { stdio: "ignore", windowsHide: true });
      }
      optionFile = path.join(credentialDir, "client.cnf");
      fs.writeFileSync(optionFile, [
        "[client]",
        `user=${restoreAccount}`,
        `password=${restorePassword}`,
        "",
      ].join("\n"), { encoding: "utf8", mode: 0o600 });
      const restoreOnly = makeRestoreOnlyCopy(credentialDir);
      await runRestore(optionFile, restoreOnly.restoreSqlPath);
      const restored = await inventory(admin, clone);
      const restoreChecks = {
        tables: same(restored.tables, before.tables),
        counts: same(restored.counts, before.counts),
        checksums: same(restored.checksums, before.checksums),
        ddl: same(restored.ddl, before.ddl),
        constraints: same(restored.constraints, before.constraints),
        foreignKeys: same(restored.foreignKeys, before.foreignKeys),
        indexes: same(restored.indexes, before.indexes),
        triggers: same(restored.triggers, before.triggers),
      };
      if (Object.values(restoreChecks).some((value) => !value)) {
        throw new Error(`Restore comparison failed: ${JSON.stringify(restoreChecks)}`);
      }

      const test = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: clone,
      });
      try {
        const legacyTriggerBehavior = isPhase4E3 ? null : await verifyLegacyTriggerBehavior(test);
        const migrations = isPhase4E3
          ? ["004_support_average_paddle_weight.up.sql"]
          : ["002_separate_technical_radar_invalidation.up.sql", "003_support_guest_checkout.up.sql"];
        if (isPhase4E3) {
          const [[averageBefore]] = await test.query(
            "SELECT COUNT(*) count FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='paddle_specs' AND COLUMN_NAME='average_weight_g'",
            [clone],
          );
          if (Number(averageBefore.count) !== 0) throw new Error("Migration 004 is already present in restored backup");
        }
        for (const migration of migrations) {
          const sql = fs.readFileSync(path.join(__dirname, "../migrations", migration), "utf8");
          for (const statement of splitMigration(sql)) await test.query(statement);
        }
        const [triggers] = await test.query(
          "SELECT TRIGGER_NAME FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=? ORDER BY TRIGGER_NAME",
          [clone],
        );
        const [[userIdColumn]] = await test.query(
          "SELECT IS_NULLABLE,COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='user_id'",
          [clone],
        );
        const [[checkoutToken]] = await test.query(
          "SELECT IS_NULLABLE,COLUMN_TYPE,COLUMN_KEY FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='checkout_token'",
          [clone],
        );
        const [[averageWeight]] = await test.query(
          "SELECT IS_NULLABLE,COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='paddle_specs' AND COLUMN_NAME='average_weight_g'",
          [clone],
        );
        const [[averagePopulated]] = await test.query("SELECT COUNT(*) count FROM paddle_specs WHERE average_weight_g IS NOT NULL").catch(() => [[{ count: 0 }]]);
        const afterMigrations = await inventory(admin, clone);
        if (!same(afterMigrations.counts, before.counts)) throw new Error("Row counts changed after migrations");
        if (triggers.length !== 4 || userIdColumn.IS_NULLABLE !== "YES" || checkoutToken.COLUMN_KEY !== "UNI"
            || (isPhase4E3 && (!averageWeight || averageWeight.IS_NULLABLE !== "YES" || Number(averagePopulated.count) !== 0))) {
          throw new Error("Migration postconditions failed");
        }

        await admin.query(`DROP USER '${restoreAccount}'@'${restoreHost}'`);
        restoreAccountCreated = false;
        removeCredentialDirectory(credentialDir);
        credentialDir = undefined;
        optionFile = undefined;

        if (!isPhase4E3) {
          const passwordHash = await bcrypt.hash(fixturePassword, 10);
          await test.query(
            "INSERT INTO users (full_name,email,password,role_id) VALUES (?,?,?,1),(?,?,?,2)",
            [
              "Admin 4D6B Clone", "uat.admin@luzzshop.test", passwordHash,
              "User 4D6B Clone", "uat.user@luzzshop.test", passwordHash,
            ],
          );
        }

        process.stdout.write(`${JSON.stringify({
          mode,
          clone,
          backupPath,
          backupBytes: fs.statSync(backupPath).size,
          backupSha256,
          restorePassed: true,
          restoreChecks,
          restoreOnly: {
            removedDefiners: restoreOnly.removedDefiners,
            originalBytes: restoreOnly.originalBytes,
            restoreOnlyBytes: restoreOnly.restoreOnlyBytes,
            originalSha256: restoreOnly.originalSha256,
            restoreOnlySha256: restoreOnly.restoreOnlySha256,
            diffAuditPassed: restoreOnly.diffAuditPassed,
          },
          legacyTriggerBehavior,
          tableCount: restored.tables.length,
          triggerCountBefore: restored.triggers.length,
          triggerCountAfter: triggers.length,
          rowCounts: restored.counts,
          ordersUserId: userIdColumn,
          checkoutToken,
          averageWeight: averageWeight || null,
          averageWeightPopulatedRows: Number(averagePopulated.count),
          appliedMigrations: isPhase4E3 ? ["004"] : ["002", "003"],
          fixtureEmails: isPhase4E3 ? [] : ["uat.admin@luzzshop.test", "uat.user@luzzshop.test"],
          restorePrincipal: `${restoreAccount}@${restoreHost}`,
          restorePrincipalRemoved: true,
          temporaryOptionFileRemoved: true,
        }, null, 2)}\n`);
      } finally {
        await test.end();
      }
    } catch (error) {
      await admin.query(`DROP DATABASE IF EXISTS ${qid(clone)}`);
      throw error;
    }
  } finally {
    if (restoreAccountCreated) {
      await admin.query(`DROP USER IF EXISTS '${restoreAccount}'@'${restoreHost}'`).catch(() => {});
    }
    if (credentialDir) removeCredentialDirectory(credentialDir);
    await admin.end();
  }
}

main().catch((error) => {
  process.stderr.write(`${JSON.stringify({ fatal: true, code: error.code, message: error.message })}\n`);
  process.exitCode = 1;
});
