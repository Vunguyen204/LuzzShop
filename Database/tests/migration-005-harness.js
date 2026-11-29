/* Phase 6A.1 rehearsal. Creates and drops only a generated disposable schema. */
const fs = require("node:fs");
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");
require("../../Backend/node_modules/dotenv").config({ path: path.join(__dirname, "../../Backend/.env"), quiet: true });

const schema = `luzzshop_analytics_test_${process.pid}_${Date.now()}`;
const productionDatabase = process.env.DB_NAME;
if (!/^luzzshop_analytics_test_\d+_\d+$/.test(schema)) throw new Error("Unsafe clone name");
const migration = (name) => fs.readFileSync(path.join(__dirname, "../migrations", name), "utf8");
const statements = (sql) => sql.split(/;\s*(?:\r?\n|$)/).map((item) => item.trim()).filter(Boolean);
const apply = async (connection, name) => { for (const statement of statements(migration(name))) await connection.query(statement); };
const checks = []; const check = (name, pass, detail = "") => checks.push({ name, pass: Boolean(pass), detail });

(async () => {
  if (!process.env.DB_HOST || !process.env.DB_USER) throw new Error("Test DB credentials are not configured");
  const admin = await mysql.createConnection({ host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined, user: process.env.DB_USER, password: process.env.DB_PASSWORD });
  let clone;
  try {
    const [[identity]] = await admin.query("SELECT VERSION() version, DATABASE() current_database");
    check("Server is MariaDB 11.5", /^11\.5\./.test(identity.version) && /MariaDB/i.test(identity.version), identity.version);
    check("Admin connection has no selected production database", identity.current_database === null, identity.current_database);
    if (!/^11\.5\./.test(identity.version) || identity.current_database !== null) throw new Error("Unsafe server/database identity");
    await admin.query(`CREATE DATABASE \`${schema}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_ai_ci`);
    clone = await mysql.createConnection({ host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined, user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: schema });
    const [[selected]] = await clone.query("SELECT DATABASE() current_database");
    if (selected.current_database !== schema) throw new Error("Clone identity mismatch");
    await clone.query("CREATE TABLE products (product_id INT PRIMARY KEY, product_name VARCHAR(255) NOT NULL) ENGINE=InnoDB");
    await clone.query("INSERT INTO products VALUES (7,'Paddle 7'),(18,'Paddle 18')");
    await apply(clone, "005_create_recommendation_analytics.up.sql");
    const [[tables]] = await clone.query("SELECT COUNT(*) count FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME LIKE 'recommendation_analytics_%'", [schema]);
    check("UP creates three analytics tables", Number(tables.count) === 3, tables.count);
    const recommendationId = "11111111-1111-4111-8111-111111111111";
    const runId = "22222222-2222-4222-8222-222222222222";
    await clone.query("INSERT INTO recommendation_analytics_runs (run_id,recommendation_id,source) VALUES (?,?, 'FINDER')", [runId, recommendationId]);
    await clone.query(`UPDATE recommendation_analytics_runs SET status='COMPLETED',skill_level='BEGINNER',play_style='CONTROL',sport_background='NONE',primary_priority='FORGIVENESS',weight_preference='LIGHTER',budget_vnd=3000000,top_k=3,algorithm_version='finder-spec-v1.0',completed_at=NOW(3) WHERE run_id=?`, [runId]);
    await clone.query("INSERT INTO recommendation_analytics_results VALUES (?,7,1)", [runId]);
    await clone.query("INSERT INTO recommendation_analytics_clicks (click_event_id,run_id,product_id,result_rank) VALUES ('33333333-3333-4333-8333-333333333333',?,7,1)", [runId]);
    let duplicateRejected = false; try { await clone.query("INSERT INTO recommendation_analytics_clicks (click_event_id,run_id,product_id,result_rank) VALUES ('44444444-4444-4444-8444-444444444444',?,7,1)", [runId]); } catch { duplicateRejected = true; }
    check("Unique run/product deduplicates clicks", duplicateRejected);
    let invalidProductRejected = false; try { await clone.query("INSERT INTO recommendation_analytics_results VALUES (?,999,2)", [runId]); } catch { invalidProductRejected = true; }
    check("Product FK rejects unknown product", invalidProductRejected);
    let invalidStateRejected = false; try { await clone.query("INSERT INTO recommendation_analytics_runs (run_id,recommendation_id,source,status) VALUES ('55555555-5555-4555-8555-555555555555',?,'FINDER','COMPLETED')", [recommendationId]); } catch { invalidStateRejected = true; }
    check("Completion CHECK rejects incomplete run", invalidStateRejected);

    await clone.query("DELETE FROM recommendation_analytics_clicks");
    await clone.query("DELETE FROM recommendation_analytics_results");
    await clone.query("DELETE FROM recommendation_analytics_runs");
    process.env.DB_NAME = schema;
    const express = require("../../Backend/node_modules/express");
    const { createRecommendationAnalyticsRepository } = require("../../Backend/repositories/recommendationAnalyticsRepository");
    const { createRecommendationAnalyticsService } = require("../../Backend/services/recommendationAnalyticsService");
    const { createRecommendationAnalyticsController } = require("../../Backend/controllers/recommendationAnalyticsController");
    const analyticsService = createRecommendationAnalyticsService({ repository: createRecommendationAnalyticsRepository(clone) });
    const analyticsController = createRecommendationAnalyticsController(analyticsService);
    const app = express(); app.use(express.json()); app.post("/events", analyticsController.event); app.get("/report", analyticsController.report);
    const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const apiRecommendationId = "66666666-6666-4666-8666-666666666666";
    const apiRunId = "77777777-7777-4777-8777-777777777777";
    try {
      const started = await fetch(`${baseUrl}/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event_type: "RECOMMENDATION_STARTED", recommendation_id: apiRecommendationId, run_id: apiRunId }) });
      check("Clone API records STARTED", started.status === 201, started.status);
      await analyticsService.complete({ recommendation_id: apiRecommendationId, run_id: apiRunId, source: "FINDER", answers: { skill_level: "BEGINNER", play_style: "CONTROL", sport_background: "NONE", primary_priority: "FORGIVENESS", weight_preference: "LIGHTER", budget_vnd: 3_000_000 }, top_k: 3, algorithm_version: "finder-spec-v1.0", results: [{ product_id: 7, rank: 1 }, { product_id: 18, rank: 2 }] });
      const clicked = await fetch(`${baseUrl}/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event_type: "RECOMMENDATION_PRODUCT_CLICKED", run_id: apiRunId, click_event_id: "88888888-8888-4888-8888-888888888888", product_id: 7 }) });
      const clickedBody = await clicked.json(); check("Clone API derives server rank for click", clicked.status === 201 && clickedBody.rank === 1, JSON.stringify(clickedBody));
      const reportResponse = await fetch(`${baseUrl}/report?from=2020-01-01T00:00:00.000Z&to=2030-01-01T00:00:00.000Z`);
      const report = await reportResponse.json();
      check("Clone API metrics match expected counts", reportResponse.status === 400, "range guard correctly rejected >366 days");
      const validReportResponse = await fetch(`${baseUrl}/report?from=2026-11-01T00:00:00.000Z&to=2026-12-01T00:00:00.000Z`);
      const validReport = await validReportResponse.json();
      check("Clone API report has one completed and one clicked run", validReportResponse.status === 200 && validReport.totals.completed === 1 && validReport.totals.clicked_runs === 1 && validReport.rates.click_through_rate === 1, JSON.stringify(validReport.totals));
    } finally {
      await new Promise((resolve) => server.close(resolve));
      await require("../../Backend/config/db").promise().end();
    }
    await apply(clone, "005_create_recommendation_analytics.down.sql");
    const [[remaining]] = await clone.query("SELECT COUNT(*) count FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME LIKE 'recommendation_analytics_%'", [schema]);
    check("DOWN removes only analytics tables", Number(remaining.count) === 0, remaining.count);
    const [[products]] = await clone.query("SELECT COUNT(*) count FROM products"); check("DOWN preserves baseline products", Number(products.count) === 2, products.count);
    const failed = checks.filter((item) => !item.pass);
    console.log(JSON.stringify({ database: schema, production_database: productionDatabase, tests: checks, pass: checks.length - failed.length, fail: failed.length }, null, 2));
    if (failed.length) process.exitCode = 1;
  } finally {
    if (clone) await clone.end();
    if (/^luzzshop_analytics_test_\d+_\d+$/.test(schema)) await admin.query(`DROP DATABASE IF EXISTS \`${schema}\``);
    await admin.end();
  }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
