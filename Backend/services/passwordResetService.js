const { createHash, randomBytes } = require("node:crypto");
const bcrypt = require("bcryptjs");
const nodemailer = require("nodemailer");
const db = require("../config/db");

const digest = (token) => createHash("sha256").update(token, "ascii").digest();
const expireUnused = "UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP(3) WHERE user_id = ? AND used_at IS NULL";

function configuration() {
  if (process.env.PASSWORD_RESET_ENABLED !== "true" || process.env.NODE_ENV === "production") return null;
  const host = process.env.PASSWORD_RESET_SMTP_HOST;
  const port = Number(process.env.PASSWORD_RESET_SMTP_PORT);
  const from = process.env.PASSWORD_RESET_FROM;
  try {
    const frontend = new URL(process.env.PASSWORD_RESET_FRONTEND_URL);
    if (host !== "127.0.0.1" || !Number.isInteger(port) || port < 1024 || port > 65535 ||
        !/^[^\s@]+@example\.test$/i.test(from ?? "") ||
        !["http:", "https:"].includes(frontend.protocol) ||
        !["localhost", "127.0.0.1", "[::1]"].includes(frontend.hostname) ||
        frontend.username || frontend.password || frontend.pathname !== "/" || frontend.search || frontend.hash) return null;
    return { host, port, from, frontend: frontend.origin };
  } catch {
    return null;
  }
}

async function transaction(action) {
  const connection = await db.promise().getConnection();
  try {
    await connection.beginTransaction();
    const result = await action(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function issue(email, config) {
  await transaction(async (connection) => {
    const [[user]] = await connection.execute(
      "SELECT user_id, email, session_version, is_locked FROM users WHERE email = ? FOR UPDATE", [email],
    );
    if (!user || user.is_locked) return;
    const token = randomBytes(32).toString("base64url");
    const link = new URL("/reset-password", config.frontend);
    link.hash = new URLSearchParams({ token }).toString();
    await connection.execute(expireUnused, [user.user_id]);
    await connection.execute(`
      INSERT INTO password_reset_tokens (user_id, token_hash, session_version, expires_at, created_at)
      VALUES (?, ?, ?, UTC_TIMESTAMP(3) + INTERVAL 20 MINUTE, UTC_TIMESTAMP(3))
    `, [user.user_id, digest(token), user.session_version]);
    // Keep the previous link valid if the local SMTP server rejects the message.
    const transport = nodemailer.createTransport({
      host: config.host, port: config.port, secure: false, ignoreTLS: true,
      connectionTimeout: 2000, greetingTimeout: 2000, socketTimeout: 3000,
      disableFileAccess: true, disableUrlAccess: true,
    });
    await transport.sendMail({
      from: config.from,
      to: { address: user.email },
      subject: "Đặt lại mật khẩu LuzzShop",
      text: `Mở liên kết sau trong vòng 20 phút để đặt lại mật khẩu:\n${link.href}\n\nNếu bạn không yêu cầu, hãy bỏ qua thư này.`,
    });
  });
}

async function reset(token, password) {
  const hash = digest(token);
  const [[candidate]] = await db.promise().execute(`
    SELECT user_id FROM password_reset_tokens
    WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(3)
  `, [hash]);
  if (!candidate) return false;
  return transaction(async (connection) => {
    const [[user]] = await connection.execute(
      "SELECT password, session_version, is_locked FROM users WHERE user_id = ? FOR UPDATE", [candidate.user_id],
    );
    if (!user || user.is_locked) return false;
    const [[valid]] = await connection.execute(`
      SELECT reset_id FROM password_reset_tokens
      WHERE token_hash = ? AND user_id = ? AND session_version = ?
        AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(3) FOR UPDATE
    `, [hash, candidate.user_id, user.session_version]);
    if (!valid) return false;
    if (await bcrypt.compare(password, user.password)) return "unchanged";
    const newHash = await bcrypt.hash(password, 10);
    await connection.execute("UPDATE users SET password = ?, session_version = session_version + 1 WHERE user_id = ?",
      [newHash, candidate.user_id]);
    await connection.execute(expireUnused, [candidate.user_id]);
    return true;
  });
}

module.exports = { configuration, issue, reset };
