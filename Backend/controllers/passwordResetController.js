const { configuration, issue, reset } = require("../services/passwordResetService");

const limits = new Map();
const queue = [];
let running = false;
const windowMs = 15 * 60_000;

function allowed(key, maximum) {
  const now = Date.now();
  let slot = limits.get(key);
  if (!slot || slot.until <= now) {
    if (limits.size >= 10_000) {
      for (const [id, value] of limits) if (value.until <= now) limits.delete(id);
      if (limits.size >= 10_000) return false;
    }
    slot = { until: now + windowMs, count: 0 };
    limits.set(key, slot);
  }
  if (slot.count >= maximum) return false;
  slot.count++;
  return true;
}

function enqueue(job) {
  if (queue.length >= 32) return;
  queue.push(job);
  if (running) return;
  running = true;
  setImmediate(async () => {
    while (queue.length) {
      try {
        await queue.shift()();
      } catch {
        console.warn("Password reset sandbox delivery failed");
      }
    }
    running = false;
  });
}

const limited = (res) => res.status(429).json({ message: "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau." });
const unavailable = (res) => res.status(503).json({ message: "Tính năng đặt lại mật khẩu chưa khả dụng." });
const invalidToken = (res) => res.status(400).json({ message: "Liên kết đặt lại không hợp lệ hoặc đã hết hạn." });

exports.forgotPassword = (req, res) => {
  const config = configuration();
  if (!config) return unavailable(res);
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  if (!email || [...email].length > 100 || !/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/u.test(email)) {
    return res.status(400).json({ field: "email", message: "Nhập địa chỉ email hợp lệ." });
  }
  const emailKey = email.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  if (!allowed(`request-ip:${req.ip}`, 20) || !allowed(`request-email:${emailKey}`, 3)) return limited(res);
  enqueue(() => issue(email, config));
  return res.status(202).json({ message: "Nếu email thuộc một tài khoản, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu." });
};

exports.resetPassword = async (req, res) => {
  if (!configuration()) return unavailable(res);
  if (!allowed(`reset-ip:${req.ip}`, 20)) return limited(res);
  const { token, new_password: password } = req.body ?? {};
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return invalidToken(res);
  if (typeof password !== "string" || !password.trim() || Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ field: "new_password", message: "Nhập mật khẩu mới có tối đa 72 byte UTF-8." });
  }
  try {
    const result = await reset(token, password);
    if (!result) return invalidToken(res);
    if (result === "unchanged") {
      return res.status(400).json({ field: "new_password", message: "Mật khẩu mới phải khác mật khẩu hiện tại." });
    }
    return res.json({ message: "Đã đặt lại mật khẩu. Vui lòng đăng nhập." });
  } catch {
    return res.status(500).json({ message: "Không thể đặt lại mật khẩu lúc này. Vui lòng thử lại." });
  }
};
