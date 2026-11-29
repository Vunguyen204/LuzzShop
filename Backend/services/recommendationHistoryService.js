const { createHash, randomUUID } = require("node:crypto");
const db = require("../config/db").promise();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validId = (value) => typeof value === "string" && UUID.test(value);
const parse = (value) => typeof value === "string" ? JSON.parse(value) : value;
const metadata = `history_id,source,algorithm_version,rules_version,
  DATE_FORMAT(recommended_at,'%Y-%m-%dT%H:%i:%s.%fZ') AS recommended_at,
  DATE_FORMAT(saved_at,'%Y-%m-%dT%H:%i:%s.%fZ') AS saved_at`;
const format = ({ criteria, snapshot, ...row }) => ({
  ...row, criteria: parse(criteria), saved: row.saved_at !== null,
  ...(snapshot === undefined ? {} : { snapshot: parse(snapshot) }),
});

const createRecommendationHistory = (executor = db) => ({
  async record(userId, source, requestKey, result, scope = "") {
    const criteria = JSON.stringify(result.input);
    const inputHash = createHash("sha256").update(criteria).digest("hex");
    const snapshot = JSON.stringify({
      results: result.results.map(({
        product_id, product_name, slug, image_url, rank, suitability, breakdown,
        price, total_stock, reasons, tradeoffs, missing_specs, sources,
      }) => ({
        product_id, product_name, slug, image_url, rank, suitability, breakdown,
        price_at_recommendation: price, stock_at_recommendation: total_stock,
        reasons, tradeoffs, missing_specs, sources,
      })),
      limitations: result.limitations,
      empty_result: result.empty_result || null,
    });
    await executor.execute(`INSERT INTO recommendation_history
      (history_id,user_id,source,request_key,request_scope,input_hash,criteria,snapshot,algorithm_version,rules_version,recommended_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))
      ON DUPLICATE KEY UPDATE history_id=history_id`,
    [randomUUID(), userId, source, requestKey, scope, inputHash, criteria, snapshot, result.algorithm.version, result.algorithm.rule_version]);
    const [[row]] = await executor.execute(
      "SELECT history_id,input_hash FROM recommendation_history WHERE user_id=? AND source=? AND request_scope=? AND request_key=?",
      [userId, source, scope, requestKey],
    );
    return row?.input_hash === inputHash ? row.history_id : null;
  },
  async safeRecord(user, source, key, result, scope) {
    if (!user?.user_id || Number(user.role_id) !== 2) return null;
    try {
      return await this.record(user.user_id, source, key, result, scope);
    } catch (error) {
      console.warn("Recommendation history skipped:", error.code || "INTERNAL_ERROR");
      return null;
    }
  },
  async list(userId, { page, limit, saved }) {
    const filter = saved ? " AND saved_at IS NOT NULL" : "";
    const [rows] = await executor.execute(`SELECT ${metadata},criteria FROM recommendation_history
      WHERE user_id=?${filter} ORDER BY recommended_at DESC,history_id DESC LIMIT ? OFFSET ?`,
    [userId, limit + 1, (page - 1) * limit]);
    return { items: rows.slice(0, limit).map(format), page, limit, has_more: rows.length > limit };
  },
  async detail(userId, id) {
    const [[row]] = await executor.execute(
      `SELECT ${metadata},criteria,snapshot FROM recommendation_history WHERE user_id=? AND history_id=?`, [userId, id],
    );
    return row ? format(row) : null;
  },
  async save(userId, id, saved) {
    const value = saved ? "COALESCE(saved_at,UTC_TIMESTAMP(3))" : "NULL";
    await executor.execute(`UPDATE recommendation_history SET saved_at=${value} WHERE user_id=? AND history_id=?`, [userId, id]);
    return this.detail(userId, id);
  },
  async currentProducts(snapshot) {
    const ids = snapshot.results.map((item) => item.product_id);
    if (!ids.length) return [];
    const placeholders = ids.map(() => "?").join(",");
    const [rows] = await executor.execute(`SELECT p.product_id,p.slug,p.status,p.price,
      COALESCE(SUM(CASE WHEN v.status=1 THEN GREATEST(v.stock,0) ELSE 0 END),0) AS total_stock
      FROM products p LEFT JOIN product_variants v ON v.product_id=p.product_id
      WHERE p.product_id IN (${placeholders}) GROUP BY p.product_id,p.slug,p.status,p.price`, ids);
    return rows.map((row) => ({
      product_id: row.product_id, slug: row.slug, active: Number(row.status) === 1,
      price: Number(row.price), total_stock: Number(row.total_stock),
    }));
  },
  async remove(userId, id) {
    const [result] = await executor.execute("DELETE FROM recommendation_history WHERE user_id=? AND history_id=?", [userId, id]);
    return result.affectedRows === 1;
  },
});

module.exports = { validId, createRecommendationHistory, recommendationHistory: createRecommendationHistory() };
