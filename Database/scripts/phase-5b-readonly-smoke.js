const path = require("node:path");
const mysql = require(path.join(__dirname, "../../Backend/node_modules/mysql2/promise"));
require(path.join(__dirname, "../../Backend/node_modules/dotenv")).config({
  path: path.join(__dirname, "../../Backend/.env"), quiet: true,
});

const expectedDatabase = "luzzshop";
const tables = ["products", "product_variants", "paddle_specs", "paddle_spec_sources"];
const scenarios = [
  ["S1", "BEGINNER", "CONTROL", "NONE", "FORGIVENESS", "MEDIUM", 8_000_000],
  ["S2", "INTERMEDIATE", "CONTROL", "NONE", "BALANCED", "MEDIUM", 8_000_000],
  ["S3", "ADVANCED", "POWER", "TENNIS", "REACH", "MEDIUM", 8_000_000],
  ["S4", "INTERMEDIATE", "BALANCED", "TENNIS", "TWO_HANDED", "NO_PREFERENCE", 8_000_000],
  ["S5", "INTERMEDIATE", "BALANCED", "BADMINTON", "MANEUVERABILITY", "LIGHTER", 8_000_000],
  ["S6", "BEGINNER", "CONTROL", "TABLE_TENNIS", "FORGIVENESS", "MEDIUM", 8_000_000],
  ["S7", "INTERMEDIATE", "BALANCED", "NONE", "BALANCED", "MEDIUM", 4_000_000],
  ["S8", "INTERMEDIATE", "BALANCED", "NONE", "BALANCED", "MEDIUM", 3_000_000],
  ["S9", "UNSURE", "UNSURE", "NONE", "UNSURE", "NO_PREFERENCE", 8_000_000],
];

const snapshot = async (connection) => {
  const result = {};
  for (const table of tables) {
    const [[row]] = await connection.query(`SELECT COUNT(*) count FROM ${table}`);
    result[table] = Number(row.count);
  }
  return result;
};

(async () => {
  let connection; let server;
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST, port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
      user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
    });
    const [[identity]] = await connection.query("SELECT DATABASE() database_name, VERSION() version");
    if (identity.database_name !== expectedDatabase) throw new Error(`Refusing unexpected database: ${identity.database_name}`);
    const before = await snapshot(connection);
    const app = require(path.join(__dirname, "../../Backend/server"));
    await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
    const url = `http://127.0.0.1:${server.address().port}/api/paddle-finder/recommendations`;
    const outputs = [];
    for (const [id, skill_level, play_style, sport_background, primary_priority, weight_preference, budget_vnd] of scenarios) {
      const response = await fetch(url, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: { skill_level, play_style, sport_background, primary_priority, weight_preference, budget_vnd }, top_k: 5 }),
      });
      const body = await response.json();
      if (response.status !== 200) throw new Error(`${id} failed with HTTP ${response.status}`);
      outputs.push({ id, ranking: body.results.map((item) => item.product_id), scores: body.results.map((item) => item.suitability.score), empty: body.empty_result?.code || null });
    }
    const after = await snapshot(connection);
    if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error("Read-only invariant failed: row counts changed");
    console.log(JSON.stringify({ database: identity.database_name, version: identity.version, before, after, scenarios: outputs, pass: true }, null, 2));
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (connection) await connection.end();
    const pool = require(path.join(__dirname, "../../Backend/config/db"));
    await pool.promise().end().catch(() => {});
  }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
