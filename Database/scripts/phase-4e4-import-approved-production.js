/* Guarded Phase 4E.4 import. Defaults to PLAN ONLY and never prints credentials/JWT. */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const mysql = require("../../Backend/node_modules/mysql2/promise");
const jwt = require("../../Backend/node_modules/jsonwebtoken");
require("../../Backend/node_modules/dotenv").config({ path: path.resolve(__dirname, "../../Backend/.env"), quiet: true });

const planPath = path.resolve(__dirname, "../../docs/paddle-finder/phase-4e4-paddle-spec-import-plan.json");
const expectedPlanHash = "70175690BBBC322DD974D5AECBA1AFED8AA1A1181033904BF8FAD5E495D709A9";
const approvedIds = [18, 20, 21];
const execute = process.argv.includes("--execute");
const databaseArgument = process.argv.find((argument) => argument.startsWith("--database="));
const targetDatabase = databaseArgument?.slice("--database=".length) || process.env.DB_NAME;
const apiBase = process.env.PADDLE_IMPORT_API_BASE || "http://127.0.0.1:5000/api/admin/paddle-specs";
const safeClonePattern = /^luzzshop_(?:it|uat|clone|4e4)_[a-z0-9_]+$/i;
const productionConfirmation = "IMPORT APPROVED PADDLE SPECS 18 20 21 TO LUZZSHOP";
const cloneConfirmation = "IMPORT APPROVED PADDLE SPECS 18 20 21 TO CLONE";

const hash = crypto.createHash("sha256").update(fs.readFileSync(planPath)).digest("hex").toUpperCase();
if (hash !== expectedPlanHash) throw new Error("Safety stop: approved import plan hash changed");
const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
const items = plan.products.filter((item) => approvedIds.includes(item.product_id));
if (items.length !== 3 || items.some((item) => item.operation !== "INSERT_NEW_DRAFT")) {
  throw new Error("Safety stop: approved product allowlist mismatch");
}
for (const item of items) {
  if (!item.proposed_technical_payload || !item.proposed_source_payload
      || Object.hasOwn(item.proposed_source_payload, "verification_status")
      || Object.hasOwn(item.proposed_source_payload, "review_decision")) {
    throw new Error(`Safety stop: invalid approved payload for product ${item.product_id}`);
  }
}

const equalValue = (actual, expected) => expected === null ? actual === null
  : (typeof expected === "number" ? Number(actual) === expected : actual === expected);
const technicalMatches = (spec, payload) => Object.entries(payload).every(([field, value]) => equalValue(spec?.[field], value));

async function request(endpoint, token, method = "GET", body) {
  const response = await fetch(`${apiBase}${endpoint}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${method} ${endpoint} failed ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

(async () => {
  if (!execute) {
    process.stdout.write(`${JSON.stringify({
      mode: "PLAN ONLY",
      productionMutationPerformed: false,
      targetDatabase: targetDatabase || null,
      approvedProductIds: approvedIds,
      planSha256: hash,
      requiredConfirmation: targetDatabase === "luzzshop" ? productionConfirmation : cloneConfirmation,
    }, null, 2)}\n`);
    return;
  }

  const isProduction = targetDatabase === "luzzshop";
  if (!isProduction && !safeClonePattern.test(targetDatabase || "")) {
    throw new Error("Safety stop: execution target must be luzzshop or an explicitly named disposable clone");
  }
  if (process.env.PADDLE_IMPORT_ALLOW_EXECUTE !== "1") {
    throw new Error("Safety stop: PADDLE_IMPORT_ALLOW_EXECUTE=1 is required");
  }
  const expectedConfirmation = isProduction ? productionConfirmation : cloneConfirmation;
  if (process.env.PADDLE_IMPORT_CONFIRMATION !== expectedConfirmation) {
    throw new Error("Safety stop: explicit import confirmation mismatch");
  }
  if (process.env.PADDLE_IMPORT_API_TARGET !== targetDatabase) {
    throw new Error("Safety stop: Admin API target attestation does not match database target");
  }

  const db = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: targetDatabase,
  });
  const report = {
    mode: "EXECUTE", target: targetDatabase, planSha256: hash, before: {},
    imported: [], skipped: [], productionWrite: isProduction,
  };
  try {
    const [[identity]] = await db.query("SELECT DATABASE() db,VERSION() version");
    if (identity.db !== targetDatabase || !identity.version.startsWith("11.5.2-MariaDB")) {
      throw new Error("Safety stop: database identity mismatch");
    }
    const [[before]] = await db.query("SELECT (SELECT COUNT(*) FROM paddle_specs) specs,(SELECT COUNT(*) FROM paddle_spec_sources) sources");
    report.before = { specs: Number(before.specs), sources: Number(before.sources) };
    const isBeforeImport = report.before.specs === 2 && report.before.sources === 1;
    const isAfterImport = report.before.specs === 5 && report.before.sources === 4;
    if (!isBeforeImport && !isAfterImport) throw new Error("Safety stop: Paddle Specs baseline count changed");

    const [existing] = await db.query("SELECT product_id,verification_status,data_completeness FROM paddle_specs ORDER BY product_id");
    const expectedIds = isBeforeImport ? [7, 24] : [7, 18, 20, 21, 24];
    if (JSON.stringify(existing.map((row) => Number(row.product_id))) !== JSON.stringify(expectedIds)) {
      throw new Error("Safety stop: existing product IDs changed");
    }
    const [[product24]] = await db.query(`SELECT ps.*,(SELECT COUNT(*) FROM paddle_spec_sources s WHERE s.paddle_spec_id=ps.paddle_spec_id) source_count
      FROM paddle_specs ps WHERE product_id=24`);
    const technicalFields = ["static_weight_min_g","static_weight_max_g","average_weight_g","core_thickness_mm","paddle_length_mm","paddle_width_mm","handle_length_mm","grip_circumference_mm","balance_point_mm","swing_weight","twist_weight","face_material","core_material","construction","paddle_shape","power_score","control_score","spin_score","forgiveness_score","maneuverability_score","comfort_score"];
    if (!product24 || product24.verification_status !== "DRAFT" || Number(product24.data_completeness) !== 0
      || Number(product24.source_count) !== 0 || technicalFields.some((field) => product24[field] !== null)) {
      throw new Error("Safety stop: product 24 is no longer the expected empty DRAFT");
    }
    const [[admin]] = await db.query("SELECT user_id FROM users WHERE role_id=1 ORDER BY user_id LIMIT 1");
    if (!admin || !process.env.JWT_SECRET) throw new Error("Safety stop: Admin/JWT unavailable");
    const token = jwt.sign({ id: admin.user_id }, process.env.JWT_SECRET, { expiresIn: "10m" });

    const [targets] = await db.query("SELECT product_id FROM paddle_specs WHERE product_id IN (18,20,21) ORDER BY product_id");
    if (targets.length && targets.length !== approvedIds.length) {
      throw new Error("Safety stop: partial prior import detected; no overwrite attempted");
    }
    if (targets.length === approvedIds.length) {
      for (const item of items) {
        const actual = await request(`/${item.product_id}`, token);
        const source = actual.sources.find((entry) => entry.source_locator === item.proposed_source_payload.source_locator);
        if (!technicalMatches(actual.spec, item.proposed_technical_payload)
          || actual.spec.verification_status !== "DRAFT" || !source || source.verification_status !== "PENDING"
          || actual.sources.length !== 1 || actual.spec.power_score !== null) {
          throw new Error(`Safety stop: existing product ${item.product_id} does not match the approved idempotent state`);
        }
        report.skipped.push({ product_id: item.product_id, reason: "already_matches_approved_payload" });
      }
      report.after = report.before;
      report.idempotent = true;
      report.success = true;
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
      return;
    }

    for (const item of items) {
      const detailBefore = await request(`/${item.product_id}`, token);
      if (detailBefore.spec) throw new Error(`Safety stop: product ${item.product_id} gained a spec during preflight`);
      await request(`/${item.product_id}`, token, "POST", {});
      await request(`/${item.product_id}/technical`, token, "PUT", item.proposed_technical_payload);
      await request(`/${item.product_id}/sources`, token, "POST", item.proposed_source_payload);
      const actual = await request(`/${item.product_id}`, token);
      const source = actual.sources.find((entry) => entry.source_locator === item.proposed_source_payload.source_locator);
      if (!technicalMatches(actual.spec, item.proposed_technical_payload)
        || actual.spec.verification_status !== "DRAFT" || !source || source.verification_status !== "PENDING"
        || actual.sources.length !== 1 || actual.spec.power_score !== null) {
        throw new Error(`Postcondition failed for product ${item.product_id}; no automatic rollback attempted`);
      }
      report.imported.push({
        product_id: item.product_id, paddle_spec_id: actual.spec.paddle_spec_id,
        source_id: source.paddle_spec_source_id, verification_status: actual.spec.verification_status,
        source_status: source.verification_status, quality: actual.quality,
      });
    }

    const [[after]] = await db.query("SELECT (SELECT COUNT(*) FROM paddle_specs) specs,(SELECT COUNT(*) FROM paddle_spec_sources) sources");
    report.after = { specs: Number(after.specs), sources: Number(after.sources) };
    if (report.after.specs !== 5 || report.after.sources !== 4) throw new Error("Final count postcondition failed");
    const [[protectedRows]] = await db.query(`SELECT
      (SELECT COUNT(*) FROM paddle_specs WHERE product_id=7 AND verification_status='DRAFT' AND data_completeness=77.50) product7_ok,
      (SELECT COUNT(*) FROM paddle_specs WHERE product_id=24 AND verification_status='DRAFT' AND data_completeness=0.00) product24_ok`);
    if (Number(protectedRows.product7_ok) !== 1 || Number(protectedRows.product24_ok) !== 1) throw new Error("Protected product postcondition failed");
    report.protectedProductsUnchanged = true;
    report.success = true;
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } finally { await db.end(); }
})().catch((error) => {
  process.stderr.write(`${JSON.stringify({ fatal: true, message: error.message, automaticRollback: false }, null, 2)}\n`);
  process.exitCode = 1;
});
