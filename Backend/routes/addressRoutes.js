const express = require("express");
const db = require("../config/db").promise();
const { authenticate } = require("../middleware/authMiddleware");
const { validateRecipient, addressIdOf } = require("../services/shippingRecipient");

const router = express.Router();
const fields = "address_id, full_name, phone, address, is_default, created_at, updated_at";
const writable = new Set(["full_name", "phone", "address"]);
const fail = (status, message, field) => Object.assign(new Error(message), { status, field });
const missing = () => fail(404, "Không tìm thấy địa chỉ.");
const input = (body) => {
  if (!body || Array.isArray(body) || typeof body !== "object" || !Object.keys(body).length ||
      Object.keys(body).some((key) => !writable.has(key))) throw fail(400, "Dữ liệu địa chỉ không hợp lệ.");
  return body;
};
function recipient(body) {
  const data = validateRecipient(body);
  if (data.error) throw fail(400, data.error, data.field);
  return [data.fullName, data.phone, data.address];
}

async function find(connection, owner, id) {
  const [[row]] = await connection.execute(
    `SELECT ${fields} FROM user_addresses WHERE user_id = ? AND address_id = ?`, [owner, id],
  );
  if (!row) throw missing();
  return row;
}

function handle(action, mutation = false) {
  return async (req, res) => {
    let connection;
    try {
      const owner = req.user.user_id;
      const id = addressIdOf(req.params.id);
      if (req.params.id !== undefined && id === null) throw missing();
      if (mutation) {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const [[user]] = await connection.execute("SELECT user_id FROM users WHERE user_id = ? FOR UPDATE", [owner]);
        if (!user) throw fail(401, "Phiên đăng nhập không còn hiệu lực.");
      }
      const [status, data] = await action(connection || db, owner, id, req.body);
      if (connection) await connection.commit();
      if (status === 204) return res.status(204).end();
      return res.status(status).json(data);
    } catch (error) {
      if (connection) await connection.rollback().catch(() => {});
      return res.status(error.status || 500).json({
        message: error.status ? error.message : "Không thể xử lý sổ địa chỉ lúc này.",
        ...(error.field ? { field: error.field } : {}),
      });
    } finally {
      connection?.release();
    }
  };
}

router.use(authenticate);
router.get("/", handle(async (connection, owner) => {
  const [items] = await connection.execute(
    `SELECT ${fields} FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, address_id ASC`, [owner],
  );
  return [200, { items }];
}));
router.post("/", handle(async (connection, owner, _id, body) => {
  const values = recipient(input(body));
  const [[{ count }]] = await connection.execute("SELECT COUNT(*) AS count FROM user_addresses WHERE user_id = ?", [owner]);
  if (Number(count) >= 5) throw fail(409, "Sổ địa chỉ chỉ lưu tối đa 5 địa chỉ.");
  const [row] = await connection.execute(
    "INSERT INTO user_addresses (user_id, full_name, phone, address, is_default) VALUES (?, ?, ?, ?, ?)",
    [owner, ...values, Number(count) === 0 ? 1 : 0],
  );
  return [201, await find(connection, owner, row.insertId)];
}, true));
router.patch("/:id", handle(async (connection, owner, id, body) => {
  const current = await find(connection, owner, id);
  const values = recipient({ ...current, ...input(body) });
  await connection.execute(
    "UPDATE user_addresses SET full_name = ?, phone = ?, address = ? WHERE user_id = ? AND address_id = ?",
    [...values, owner, id],
  );
  return [200, await find(connection, owner, id)];
}, true));
router.delete("/:id", handle(async (connection, owner, id) => {
  const current = await find(connection, owner, id);
  await connection.execute("DELETE FROM user_addresses WHERE user_id = ? AND address_id = ?", [owner, id]);
  if (current.is_default) {
    await connection.execute(
      "UPDATE user_addresses SET is_default = 1 WHERE user_id = ? ORDER BY address_id ASC LIMIT 1", [owner],
    );
  }
  return [204];
}, true));
router.put("/:id/default", handle(async (connection, owner, id) => {
  const current = await find(connection, owner, id);
  if (current.is_default) return [200, current];
  await connection.execute("UPDATE user_addresses SET is_default = 0 WHERE user_id = ? AND is_default = 1", [owner]);
  await connection.execute("UPDATE user_addresses SET is_default = 1 WHERE user_id = ? AND address_id = ?", [owner, id]);
  return [200, await find(connection, owner, id)];
}, true));

module.exports = router;
