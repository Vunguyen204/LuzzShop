const db = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { sendDatabaseError } = require("../middleware/databaseError");

exports.register = async (req, res) => {
  try {
    const { full_name, email, password } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ họ tên, email và mật khẩu",
      });
    }

    const connection = db.promise();
    const [existing] = await connection.execute("SELECT 1 FROM users WHERE email = ? LIMIT 1", [email]);
    if (existing.length > 0) {
      return res.status(400).json({ message: "Email đã tồn tại" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await connection.execute(
      "INSERT INTO users (full_name, email, password, role_id) VALUES (?, ?, ?, ?)",
      [full_name, email, hashedPassword, 2],
    );
    return res.json({
      message: "Đăng ký thành công",
    });
  } catch {
    return sendDatabaseError(res, "Không thể đăng ký tài khoản lúc này.");
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Vui lòng nhập email và mật khẩu" });
  }

  if (!process.env.JWT_SECRET) {
    return sendDatabaseError(res, "Lỗi đăng nhập");
  }

  const sql = "SELECT user_id, full_name, email, phone, address, role_id, password, session_version, is_locked FROM users WHERE email = ?";

  try {
    const [result] = await db.promise().execute(sql, [email]);
    if (result.length === 0) {
      return res.status(400).json({
        message: "Email không tồn tại",
      });
    }

    const user = result[0];

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Sai mật khẩu",
      });
    }
    if (user.is_locked) return res.status(403).json({ message: "Tài khoản đang bị khóa." });

    const token = jwt.sign(
      {
        id: user.user_id,
        email: user.email,
        role_id: user.role_id,
        session_version: user.session_version,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      },
    );

    return res.json({
      message: "Đăng nhập thành công",
      token,
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        address: user.address,
        role_id: user.role_id,
      },
    });
  } catch {
    return sendDatabaseError(res, "Lỗi đăng nhập");
  }
};
