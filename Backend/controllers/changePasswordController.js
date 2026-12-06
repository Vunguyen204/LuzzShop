const bcrypt = require("bcryptjs");
const db = require("../config/db");

const attempts = new Map();
const windowMs = 15 * 60_000;
const maxTracked = 10_000;

function allowAttempt(id) {
  const now = Date.now();
  let entry = attempts.get(id);
  if (!entry || entry.expires <= now) {
    if (attempts.size >= maxTracked) {
      for (const [key, value] of attempts) if (value.expires <= now) attempts.delete(key);
      if (attempts.size >= maxTracked) return windowMs;
    }
    entry = { count: 0, expires: now + windowMs };
    attempts.set(id, entry);
  }
  if (entry.count >= 5) return entry.expires - now;
  entry.count++;
  return 0;
}

exports.changePassword = async (req, res) => {
  const { user_id: id, session_version: version } = req.user;
  const wait = allowAttempt(id);
  if (wait) {
    return res.set("Retry-After", String(Math.ceil(wait / 1000)))
      .status(429).json({ message: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." });
  }

  const { current_password: current, new_password: next } = req.body ?? {};
  if (typeof current !== "string" || !current || Buffer.byteLength(current, "utf8") > 4096) {
    return res.status(400).json({ field: "current_password", message: "Mật khẩu hiện tại không hợp lệ." });
  }
  if (typeof next !== "string" || !next.trim() || Buffer.byteLength(next, "utf8") > 72) {
    return res.status(400).json({ field: "new_password", message: "Nhập mật khẩu mới có tối đa 72 byte UTF-8." });
  }
  if (Object.keys(req.body).some((key) => key !== "current_password" && key !== "new_password")) {
    return res.status(400).json({ message: "Yêu cầu đổi mật khẩu không hợp lệ." });
  }

  const stale = () => res.status(401).json({
    code: "SESSION_REAUTH_REQUIRED",
    message: "Phiên đăng nhập không còn hiệu lực. Vui lòng đăng nhập lại.",
  });
  try {
    const connection = db.promise();
    const [[account]] = await connection.execute(
      "SELECT password FROM users WHERE user_id = ? AND session_version = ? AND is_locked = 0", [id, version],
    );
    if (!account) return stale();
    if (!await bcrypt.compare(current, account.password)) {
      return res.status(400).json({ field: "current_password", message: "Mật khẩu hiện tại không đúng." });
    }
    if (await bcrypt.compare(next, account.password)) {
      return res.status(400).json({ field: "new_password", message: "Mật khẩu mới phải khác mật khẩu hiện tại." });
    }
    const hash = await bcrypt.hash(next, 10);
    const [result] = await connection.execute(
      "UPDATE users SET password = ?, session_version = session_version + 1 WHERE user_id = ? AND session_version = ? AND is_locked = 0",
      [hash, id, version],
    );
    if (!result.affectedRows) return stale();
    return res.json({ message: "Đã đổi mật khẩu. Vui lòng đăng nhập lại." });
  } catch {
    return res.status(500).json({ message: "Không thể đổi mật khẩu lúc này. Vui lòng thử lại." });
  }
};
