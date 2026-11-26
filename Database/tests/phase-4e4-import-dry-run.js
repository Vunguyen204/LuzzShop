/* Phase 4E.4 API dry-run. Writes only to a generated disposable clone. */
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const mysql = require("../../Backend/node_modules/mysql2/promise");
const jwt = require("../../Backend/node_modules/jsonwebtoken");
require("../../Backend/node_modules/dotenv").config({ path: path.resolve(__dirname, "../../Backend/.env"), quiet: true });

const clone = `luzzshop_4e4_import_${process.pid}_${Date.now()}`;
const safeClone = /^luzzshop_4e4_import_\d+_\d+$/;
const port = 5106;
const plan = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../docs/paddle-finder/phase-4e4-paddle-spec-import-plan.json"), "utf8"));
const quoted = (value) => `\`${String(value).replace(/`/g, "``")}\``;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(endpoint, token, method = "GET", body) {
  const response = await fetch(`http://127.0.0.1:${port}/api/admin/paddle-specs${endpoint}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${method} ${endpoint} failed ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

async function waitForServer(child) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`Clone Backend exited ${child.exitCode}`);
    try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) return; } catch {}
    await delay(250);
  }
  throw new Error("Clone Backend did not start");
}

(async () => {
  if (!safeClone.test(clone) || process.env.DB_NAME !== "luzzshop") throw new Error("Safety stop: invalid production/clone identity");
  const admin = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
  });
  let backend;
  try {
    await admin.query(`CREATE DATABASE ${quoted(clone)} CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_ai_ci`);
    const [tables] = await admin.query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='luzzshop' AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME");
    if (tables.length !== 17) throw new Error(`Expected 17 production tables, found ${tables.length}`);
    await admin.query("SET FOREIGN_KEY_CHECKS=0");
    for (const { TABLE_NAME: table } of tables) {
      await admin.query(`CREATE TABLE ${quoted(clone)}.${quoted(table)} LIKE ${quoted("luzzshop")}.${quoted(table)}`);
      await admin.query(`INSERT INTO ${quoted(clone)}.${quoted(table)} SELECT * FROM ${quoted("luzzshop")}.${quoted(table)}`);
    }
    await admin.query("SET FOREIGN_KEY_CHECKS=1");

    const cloneDb = await mysql.createConnection({
      host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
      user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: clone,
    });
    // Production may already contain the approved import. Reconstruct the
    // pre-import state only in this disposable clone so the dry-run remains
    // repeatable and still exercises create + idempotency behavior.
    await cloneDb.query(`DELETE s FROM paddle_spec_sources s
      JOIN paddle_specs p ON p.paddle_spec_id=s.paddle_spec_id
      WHERE p.product_id IN (18,20,21)`);
    await cloneDb.query("DELETE FROM paddle_specs WHERE product_id IN (18,20,21)");
    const [[adminUser]] = await cloneDb.query("SELECT user_id FROM users WHERE role_id=1 ORDER BY user_id LIMIT 1");
    const before = {};
    for (const id of [7, 18, 20, 21]) {
      const [[specCount]] = await cloneDb.query("SELECT COUNT(*) count FROM paddle_specs WHERE product_id=?", [id]);
      const [[sourceCount]] = await cloneDb.query("SELECT COUNT(*) count FROM paddle_spec_sources s JOIN paddle_specs p ON p.paddle_spec_id=s.paddle_spec_id WHERE p.product_id=?", [id]);
      before[id] = { specs: Number(specCount.count), sources: Number(sourceCount.count) };
    }
    await cloneDb.end();

    backend = spawn(process.execPath, [path.resolve(__dirname, "../../Backend/server.js")], {
      cwd: path.resolve(__dirname, "../../Backend"),
      env: { ...process.env, DB_NAME: clone, PORT: String(port) },
      stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
    });
    let backendError = "";
    backend.stderr.on("data", (chunk) => { backendError += chunk.toString(); });
    await waitForServer(backend);
    if (!adminUser || !process.env.JWT_SECRET) throw new Error("Admin/JWT unavailable for clone API");
    const token = jwt.sign({ id: adminUser.user_id }, process.env.JWT_SECRET, { expiresIn: "10m" });

    const firstRun = [];
    for (const item of plan.products) {
      if (item.operation === "PRESERVE_EXISTING") {
        const detail = await request(`/${item.product_id}`, token);
        firstRun.push({ product_id: item.product_id, operation: "PRESERVED", detail });
        continue;
      }
      await request(`/${item.product_id}`, token, "POST", {});
      await request(`/${item.product_id}/technical`, token, "PUT", item.proposed_technical_payload);
      const detailWithSource = await request(`/${item.product_id}/sources`, token, "POST", item.proposed_source_payload);
      const detail = await request(`/${item.product_id}`, token);
      firstRun.push({ product_id: item.product_id, operation: "CREATED", source_id: detailWithSource.sources[0].paddle_spec_source_id, detail });
    }

    const countsAfterFirst = {};
    const checkDb = await mysql.createConnection({
      host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
      user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: clone,
    });
    for (const id of [7, 18, 20, 21]) {
      const [[row]] = await checkDb.query(`SELECT COUNT(DISTINCT p.paddle_spec_id) specs,COUNT(s.paddle_spec_source_id) sources
        FROM paddle_specs p LEFT JOIN paddle_spec_sources s ON s.paddle_spec_id=p.paddle_spec_id WHERE p.product_id=?`, [id]);
      countsAfterFirst[id] = { specs: Number(row.specs), sources: Number(row.sources) };
    }

    const secondRun = [];
    for (const item of plan.products.filter((entry) => entry.operation === "INSERT_NEW_DRAFT")) {
      const detail = await request(`/${item.product_id}`, token);
      const sourceExists = detail.sources.some((source) => source.source_locator === item.proposed_source_payload.source_locator);
      const technicalMatches = Object.entries(item.proposed_technical_payload).every(([field, value]) => {
        const actual = detail.spec[field];
        return value === null ? actual === null : String(actual) === String(value) || Number(actual) === Number(value);
      });
      secondRun.push({ product_id: item.product_id, operation: sourceExists && technicalMatches ? "SKIPPED_EXACT_MATCH" : "CONFLICT", sourceExists, technicalMatches });
    }

    const expectedAfterAdmin = [];
    const product7 = await request("/7/confirm", token, "POST", { review_note: "Clone-only Phase 4E.4 expectation test" });
    expectedAfterAdmin.push({ product_id: 7, quality: product7.quality, status: product7.spec.verification_status });
    for (const result of firstRun.filter((entry) => entry.operation === "CREATED")) {
      await request(`/${result.product_id}/sources/${result.source_id}/review`, token, "POST", { decision: "VERIFIED", review_note: "Clone-only Phase 4E.4 evidence test" });
      const confirmed = await request(`/${result.product_id}/confirm`, token, "POST", { review_note: "Clone-only Phase 4E.4 expectation test" });
      expectedAfterAdmin.push({ product_id: result.product_id, quality: confirmed.quality, status: confirmed.spec.verification_status });
    }
    await checkDb.end();

    const created = firstRun.filter((item) => item.operation === "CREATED");
    const pass = created.length === 3
      && created.every((item) => item.detail.spec.verification_status === "DRAFT"
        && item.detail.sources.length === 1
        && item.detail.sources[0].verification_status === "PENDING"
        && item.detail.spec.power_score === null
        && item.detail.spec.average_weight_g !== null)
      && secondRun.every((item) => item.operation === "SKIPPED_EXACT_MATCH")
      && expectedAfterAdmin.every((item) => item.status === "VERIFIED"
        && item.quality.technical_evidence_coverage === 100
        && item.quality.recommendation_eligible === true
        && item.quality.finder_ready === true
        && item.quality.radar_ready === false);

    process.stdout.write(`${JSON.stringify({
      clone, pass, productionWritten: false, before, countsAfterFirst,
      firstRun: firstRun.map((item) => ({
        product_id: item.product_id, operation: item.operation,
        verification_status: item.detail.spec?.verification_status,
        source_statuses: item.detail.sources?.map((source) => source.verification_status),
        average_weight_g: item.detail.spec?.average_weight_g,
        static_weight_min_g: item.detail.spec?.static_weight_min_g,
        static_weight_max_g: item.detail.spec?.static_weight_max_g,
        technical_completeness: item.detail.quality?.technical_completeness,
        technical_evidence_coverage: item.detail.quality?.technical_evidence_coverage,
      })),
      secondRun, expectedAfterAdmin,
    }, null, 2)}\n`);
    if (!pass) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`${JSON.stringify({ fatal: true, message: error.message }, null, 2)}\n`);
    process.exitCode = 1;
  } finally {
    if (backend && backend.exitCode === null) { backend.kill(); await delay(500); }
    if (safeClone.test(clone)) await admin.query(`DROP DATABASE IF EXISTS ${quoted(clone)}`);
    await admin.end();
  }
})();
