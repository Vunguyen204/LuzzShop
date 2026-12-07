const db = require("../config/db").promise();

const createRecommendationAnalyticsRepository = (executor = db) => ({
  async startRun(input) {
    const [result] = await executor.query(`
      INSERT IGNORE INTO recommendation_analytics_runs
        (run_id,recommendation_id,source,status,started_at)
      VALUES (?,?,?,'STARTED',UTC_TIMESTAMP(3))`,
    [input.run_id, input.recommendation_id, input.source]);
    const [[row]] = await executor.query("SELECT run_id,recommendation_id,source,status FROM recommendation_analytics_runs WHERE run_id=?", [input.run_id]);
    return { inserted: result.affectedRows === 1, row };
  },

  async completeRun(input) {
    const ownsConnection = typeof executor.getConnection === "function";
    const connection = ownsConnection ? await executor.getConnection() : executor;
    try {
      await connection.beginTransaction();
      const [[run]] = await connection.query("SELECT * FROM recommendation_analytics_runs WHERE run_id=? FOR UPDATE", [input.run_id]);
      if (!run) { await connection.rollback(); return { state: "MISSING" }; }
      if (run.recommendation_id !== input.recommendation_id || run.source !== input.source) { await connection.rollback(); return { state: "CONFLICT" }; }
      if (run.status !== "STARTED") { await connection.commit(); return { state: "DUPLICATE", status: run.status }; }
      const status = input.results.length ? "COMPLETED" : "EMPTY";
      await connection.query(`UPDATE recommendation_analytics_runs SET
        status=?,skill_level=?,play_style=?,sport_background=?,primary_priority=?,weight_preference=?,
        budget_vnd=?,top_k=?,algorithm_version=?,completed_at=UTC_TIMESTAMP(3) WHERE run_id=?`, [
        status, input.answers.skill_level, input.answers.play_style, input.answers.sport_background,
        input.answers.primary_priority, input.answers.weight_preference, input.answers.budget_vnd,
        input.top_k, input.algorithm_version, input.run_id,
      ]);
      for (const item of input.results) {
        await connection.query("INSERT INTO recommendation_analytics_results (run_id,product_id,result_rank) VALUES (?,?,?)", [input.run_id, item.product_id, item.rank]);
      }
      await connection.commit(); return { state: "COMPLETED", status };
    } catch (error) { await connection.rollback(); throw error; } finally { if (ownsConnection) connection.release(); }
  },

  async recordClick(input) {
    const [[result]] = await executor.query(`SELECT r.result_rank,run.source
      FROM recommendation_analytics_results r
      JOIN recommendation_analytics_runs run ON run.run_id=r.run_id
      WHERE r.run_id=? AND r.product_id=?`, [input.run_id, input.product_id]);
    if (!result) return { state: "NOT_IN_RESULT" };
    const [insert] = await executor.query(`INSERT IGNORE INTO recommendation_analytics_clicks
      (click_event_id,run_id,product_id,result_rank,clicked_at)
      VALUES (?,?,?,?,UTC_TIMESTAMP(3))`, [input.click_event_id, input.run_id, input.product_id, result.result_rank]);
    if (insert.affectedRows !== 1) {
      const [[byEvent]] = await executor.query("SELECT run_id,product_id FROM recommendation_analytics_clicks WHERE click_event_id=?", [input.click_event_id]);
      if (byEvent && (byEvent.run_id !== input.run_id || Number(byEvent.product_id) !== input.product_id)) return { state: "CONFLICT" };
    }
    return { state: insert.affectedRows === 1 ? "RECORDED" : "DUPLICATE", rank: Number(result.result_rank), source: result.source };
  },

  async metrics(filters) {
    const ownsConnection = typeof executor.getConnection === "function";
    if (!ownsConnection) return readMetrics(executor, filters);
    const connection = await executor.getConnection();
    try {
      await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
      await connection.query("START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY");
      const metrics = await readMetrics(connection, filters);
      await connection.commit();
      return metrics;
    } catch (error) {
      await connection.rollback().catch(() => {});
      throw error;
    } finally {
      connection.release();
    }
  },
});

async function readMetrics(executor, { from, to, source }) {
  const params = [from, to].map((date) => date.toISOString().slice(0, -1).replace("T", " "));
  const sourceSql = source ? " AND source=?" : ""; if (source) params.push(source);
  const [runs] = await executor.query(`SELECT run_id,source,status,skill_level,play_style,sport_background,
    primary_priority,weight_preference,budget_vnd,
    DATE_FORMAT(DATE_ADD(started_at, INTERVAL 7 HOUR), '%Y-%m-%d') AS started_day
    FROM recommendation_analytics_runs
    WHERE started_at>=? AND started_at<?${sourceSql}`, params);
  const runIds = runs.map((row) => row.run_id);
  if (!runIds.length) return { runs, results: [], clicks: [] };
  const placeholders = runIds.map(() => "?").join(",");
  const [results] = await executor.query(`SELECT r.run_id,r.product_id,r.result_rank,p.product_name
    FROM recommendation_analytics_results r JOIN products p ON p.product_id=r.product_id
    WHERE r.run_id IN (${placeholders})`, runIds);
  const [clicks] = await executor.query(`SELECT run_id,product_id,result_rank FROM recommendation_analytics_clicks WHERE run_id IN (${placeholders})`, runIds);
  return { runs, results, clicks };
}

module.exports = { createRecommendationAnalyticsRepository };
