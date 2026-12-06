const { sendDatabaseError } = require("../middleware/databaseError");
const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { authenticate, requireAdmin, requireSelfOrAdmin } = require("../middleware/authMiddleware");
const adminRole = 1; // Same role ID as requireAdmin.

function userManagementError(status, message, field) {
  return Object.assign(new Error(message), { status, field });
}

async function administerUser(req, operation) {
  const actorId = Number(req.user.user_id);
  const targetId = Number(req.params.id);
  if (!/^\d+$/.test(req.params.id) || !Number.isSafeInteger(targetId) || targetId < 1) {
    throw userManagementError(400, "Mã người dùng không hợp lệ");
  }

  const connection = await db.promise().getConnection();
  try {
    await connection.beginTransaction();
    // Serialize Admin mutations using the existing Admin role row, even if the number of Admin users changes.
    const [admin] = await connection.execute("SELECT role_id FROM roles WHERE role_id = ? FOR UPDATE", [adminRole]);
    const [users] = await connection.execute(
      "SELECT user_id, role_id, is_locked, session_version FROM users WHERE user_id IN (?, ?) ORDER BY user_id FOR UPDATE", [actorId, targetId],
    );
    const actor = users.find((user) => Number(user.user_id) === actorId);
    if (!admin.length || Number(actor?.role_id) !== adminRole || actor.is_locked ||
        actor.session_version !== req.user.session_version) {
      throw userManagementError(403, "Bạn không có quyền thực hiện thao tác này");
    }
    const target = users.find((user) => Number(user.user_id) === targetId);
    if (!target) throw userManagementError(404, "Không tìm thấy người dùng");
    await operation(connection, target, actorId === targetId);
    await connection.commit();
  } catch (error) {
    await connection.rollback().catch(() => connection.destroy());
    throw error;
  } finally {
    connection.release();
  }
}

async function preserveAdmin(connection, target) {
  if (Number(target.role_id) !== adminRole) return;
  const [admins] = await connection.execute("SELECT user_id FROM users WHERE role_id = ? FOR UPDATE", [adminRole]);
  if (admins.length <= 1) throw userManagementError(409, "Hệ thống phải còn ít nhất một quản trị viên");
}

function sendManagementError(res, error, fallback) {
  if (error.status) return res.status(error.status).json({ message: error.message, field: error.field });
  if (error.code === "ER_ROW_IS_REFERENCED_2" || error.code === "ER_ROW_IS_REFERENCED") {
    return res.status(409).json({ message: "Không thể xóa tài khoản có dữ liệu liên quan" });
  }
  return res.status(500).json({ message: fallback });
}

router.get("/", authenticate, requireAdmin, (req, res) => {
  const sql = `
    SELECT
      u.user_id,
      u.full_name,
      u.email,
      u.phone,
      u.address,
      u.created_at,
      u.role_id,
      u.is_locked,
      r.role_name
    FROM users u
    LEFT JOIN roles r ON u.role_id = r.role_id
    ORDER BY u.user_id DESC
  `;

  db.query(sql, (err, results) => {
    if (err) return sendDatabaseError(res, "Lỗi tải thông tin người dùng");

    res.json(results);
  });
});

router.get("/roles", authenticate, requireAdmin, (req, res) => {
  const sql = `
    SELECT *
    FROM roles
    ORDER BY role_id
  `;

  db.query(sql, (err, results) => {
    if (err) return sendDatabaseError(res, "Lỗi tải thông tin người dùng");

    res.json(results);
  });
});

router.put("/:id/role", authenticate, requireAdmin, async (req, res) => {
  const rawRole = req.body?.role_id;
  const role = typeof rawRole === "string" && /^\d+$/.test(rawRole) ? Number(rawRole) : rawRole;
  if (!Number.isSafeInteger(role) || role < 1) {
    return res.status(400).json({ message: "Vai trò không hợp lệ", field: "role_id" });
  }

  try {
    await administerUser(req, async (connection, target, self) => {
      if (Number(target.role_id) === role) return;
      if (self) throw userManagementError(409, "Bạn không thể tự hạ quyền quản trị");
      if (role === adminRole && target.is_locked) throw userManagementError(409, "Mở khóa tài khoản trước khi cấp quyền quản trị.");
      const [roles] = await connection.execute("SELECT role_id FROM roles WHERE role_id = ?", [role]);
      if (!roles.length) throw userManagementError(400, "Vai trò không hợp lệ", "role_id");
      if (role !== adminRole) await preserveAdmin(connection, target);
      await connection.execute("UPDATE users SET role_id = ? WHERE user_id = ?", [role, target.user_id]);
    });
    return res.json({ message: "Cập nhật quyền thành công" });
  } catch (error) {
    return sendManagementError(res, error, "Lỗi cập nhật quyền người dùng");
  }
});

router.put("/:id/lock-status", authenticate, requireAdmin, async (req, res) => {
  const locked = req.body?.is_locked;
  if (typeof locked !== "boolean" || Object.keys(req.body).length !== 1) {
    return res.status(400).json({ message: "Trạng thái khóa không hợp lệ." });
  }
  try {
    await administerUser(req, async (connection, target, self) => {
      if (self || Number(target.role_id) !== 2) {
        throw userManagementError(409, "Chỉ có thể khóa hoặc mở khóa tài khoản khách hàng khác.");
      }
      if (Boolean(target.is_locked) === locked) return;
      await connection.execute(
        "UPDATE users SET is_locked = ?, session_version = session_version + 1 WHERE user_id = ?",
        [Number(locked), target.user_id],
      );
    });
    return res.json({ is_locked: Number(locked) });
  } catch (error) {
    return sendManagementError(res, error, "Không thể cập nhật trạng thái tài khoản.");
  }
});

router.put("/:id", authenticate, requireSelfOrAdmin("id"), async (req, res) => {
  const { id } = req.params;
  const { full_name, phone, address } = req.body;

  const sql = `
    UPDATE users
    SET full_name = ?, phone = ?, address = ?
    WHERE user_id = ?
  `;

  try {
    if (Number(req.user.user_id) === Number(id)) {
      await db.promise().query(sql, [full_name, phone, address, id]);
    } else {
      await administerUser(req, (connection, target) => connection.query(sql, [full_name, phone, address, target.user_id]));
    }
    return res.json({ message: "Cập nhật người dùng thành công" });
  } catch (error) {
    return sendManagementError(res, error, "Lỗi cập nhật người dùng");
  }
});

router.delete("/:id", authenticate, requireAdmin, async (req, res) => {
  try {
    await administerUser(req, async (connection, target, self) => {
      if (self) throw userManagementError(409, "Bạn không thể tự xóa tài khoản quản trị");
      await preserveAdmin(connection, target);

      // orders and other restricted records are protected by their foreign keys.
      // The locked user row also blocks concurrent child inserts while checking the existing history cascade.
      const [history] = await connection.execute(
        "SELECT history_id FROM recommendation_history WHERE user_id = ? LIMIT 1 FOR UPDATE", [target.user_id],
      );
      if (history.length) throw userManagementError(409, "Không thể xóa tài khoản có lịch sử tư vấn");
      await connection.execute("DELETE FROM users WHERE user_id = ?", [target.user_id]);
    });
    return res.json({ message: "Xóa người dùng thành công" });
  } catch (error) {
    return sendManagementError(res, error, "Lỗi xóa người dùng");
  }
});

module.exports = router;
