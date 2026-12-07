const express = require("express");
const db = require("../config/db").promise();
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");
const { maxAmount } = require("../services/shippingPolicy");
const { normalizeCode } = require("../services/voucher");

const router = express.Router();
router.use(authenticate, requireAdmin);

const keys = ["code", "discount_type", "discount_value", "minimum_subtotal", "maximum_discount",
  "starts_at", "ends_at", "is_active", "total_limit", "per_customer_limit"];
const uintMax = 4294967295;
const integer = (value, min = 1, max = uintMax) => Number.isSafeInteger(value) && value >= min && value <= max;
const problem = (status, message) => Object.assign(new Error(message), { status });
const invalid = () => problem(400, "Cấu hình voucher không hợp lệ.");
const fields = `voucher_id, code, discount_type, discount_value, minimum_subtotal, maximum_discount,
  DATE_FORMAT(starts_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS starts_at,
  DATE_FORMAT(ends_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS ends_at, is_active, total_limit, per_customer_limit, version,
  DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS created_at,
  DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%s.%fZ') AS updated_at`;

function date(value) {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) throw invalid();
  const normalized = value.length === 20 ? value.replace("Z", ".000Z") : value;
  const parsed = new Date(normalized);
  if (!Number.isFinite(+parsed) || parsed.toISOString() !== normalized) throw invalid();
  return normalized.slice(0, -1).replace("T", " ");
}

function valuesFor(body) {
  const { discount_type: type, discount_value: value, minimum_subtotal: minimum,
    maximum_discount: cap, is_active: active, total_limit: total, per_customer_limit: customer } = body;
  const code = normalizeCode(body.code);
  const start = date(body.starts_at);
  const end = date(body.ends_at);
  if (!code || !["percentage", "fixed"].includes(type) || !integer(value, 1, type === "percentage" ? 100 : maxAmount) ||
      !integer(minimum, 0, maxAmount) || (cap !== null && (type !== "percentage" || !integer(cap, 1, maxAmount))) ||
      start >= end || typeof active !== "boolean" || (total !== null && !integer(total)) ||
      (customer !== null && !integer(customer))) throw invalid();
  return [code, type, value, minimum, cap, start, end, Number(active), total, customer];
}

function publicPolicy(row, usage) {
  const result = { ...row, is_active: Boolean(row.is_active), usage_count: Number(usage) };
  for (const key of ["starts_at", "ends_at", "created_at", "updated_at"]) {
    result[key] = result[key].replace(/(\.\d{3})\d{3}Z$/, "$1Z");
  }
  return result;
}

const policy = async (connection, id, locking = false) => {
  const [[row]] = await connection.execute(
    `SELECT ${fields} FROM vouchers WHERE voucher_id = ?${locking ? " FOR UPDATE" : ""}`, [id],
  );
  if (!row) throw problem(404, "Không tìm thấy voucher.");
  return row;
};

// Schema 017 counts every redemption. Sandbox schema 018 can release one.
async function redemptionFilter(executor, alias = "") {
  const [columns] = await executor.query("SHOW COLUMNS FROM voucher_redemptions LIKE 'released_at'");
  return columns.length ? ` AND ${alias}released_at IS NULL` : "";
}

router.get("/", async (req, res) => {
  const page = Number(req.query.page ?? 1);
  if (!integer(page)) return res.status(400).json({ message: "Trang không hợp lệ." });
  try {
    const filter = await redemptionFilter(db, "r.");
    const [rows] = await db.execute(
      `SELECT ${fields}, (SELECT COUNT(*) FROM voucher_redemptions r WHERE r.voucher_id = vouchers.voucher_id${filter}) AS usage_count
       FROM vouchers ORDER BY voucher_id DESC LIMIT 21 OFFSET ?`, [(page - 1) * 20],
    );
    res.json({ items: rows.slice(0, 20).map((row) => publicPolicy(row, row.usage_count)), page, has_next: rows.length > 20 });
  } catch (error) {
    console.error("Voucher list failed", { code: error.code || "UNKNOWN" });
    res.status(500).json({ message: "Không thể tải voucher." });
  }
});

const write = (creating) => async (req, res) => {
  let connection;
  try {
    const body = req.body || {};
    const expected = body.expected_version;
    const id = Number(req.params.id);
    const accepted = creating ? keys : [...keys, "expected_version"];
    if (Object.keys(body).length !== accepted.length || accepted.some((key) => !Object.hasOwn(body, key)) ||
        (!creating && (!integer(id) || !integer(expected)))) throw invalid();
    const values = valuesFor(body);
    connection = await db.getConnection();
    await connection.beginTransaction();
    const [[actor]] = await connection.execute(
      "SELECT role_id,is_locked,session_version FROM users WHERE user_id = ? FOR UPDATE", [req.user.user_id],
    );
    if (!actor || actor.is_locked || actor.session_version !== req.user.session_version) throw problem(401, "Phiên đăng nhập không còn hiệu lực.");
    if (Number(actor.role_id) !== 1) throw problem(403, "Bạn không có quyền quản lý voucher.");
    let target = id;
    let total = 0;
    if (creating) {
      const [inserted] = await connection.execute(
        `INSERT INTO vouchers (${keys.join(",")},created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))`, values,
      );
      target = inserted.insertId;
    } else {
      const current = await policy(connection, id, true);
      if (!current) throw problem(404, "Không tìm thấy voucher.");
      const filter = await redemptionFilter(connection);
      const [counts] = await connection.execute(
        `SELECT COUNT(*) AS uses FROM voucher_redemptions WHERE voucher_id = ?${filter}
         GROUP BY user_id LOCK IN SHARE MODE`, [id],
      );
      total = counts.reduce((sum, row) => sum + Number(row.uses), 0);
      const maximum = counts.reduce((max, row) => Math.max(max, Number(row.uses)), 0);
      const stored = publicPolicy(current, total);
      const normalized = valuesFor({ ...stored, discount_value: Number(stored.discount_value),
        minimum_subtotal: Number(stored.minimum_subtotal),
        maximum_discount: stored.maximum_discount === null ? null : Number(stored.maximum_discount) });
      if (values.every((value, index) => value === normalized[index])) {
        await connection.commit();
        return res.json(stored);
      }
      if (current.version !== expected) {
        await connection.rollback();
        return res.status(409).json({ message: "Voucher đã thay đổi. Vui lòng tải lại cấu hình.", voucher: stored });
      }
      if ((total && values[0] !== current.code) || (body.total_limit !== null && body.total_limit < total) ||
          (body.per_customer_limit !== null && body.per_customer_limit < maximum)) {
        throw problem(409, "Không thể đổi mã đã dùng hoặc hạ hạn mức dưới số lượt thực tế.");
      }
      await connection.execute(
        `UPDATE vouchers SET ${keys.map((key) => key + " = ?").join(", ")},
          version = version + 1, updated_at = UTC_TIMESTAMP(3) WHERE voucher_id = ?`, [...values, id],
      );
    }
    const result = publicPolicy(await policy(connection, target, true), total);
    await connection.commit();
    res.status(creating ? 201 : 200).json(result);
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {});
    if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "Mã voucher đã tồn tại." });
    res.status(error.status || 500).json({ message: error.status ? error.message : "Không thể lưu voucher." });
  } finally {
    connection?.release();
  }
};

router.post("/", write(true));
router.put("/:id", write(false));
module.exports = router;
