const crypto = require("node:crypto");

class ChatSessionError extends Error {
  constructor(code, message, status = 409) { super(message); this.name = "ChatSessionError"; this.code = code; this.status = status; }
}

const digest = (value) => crypto.createHash("sha256").update(value).digest("hex");
const randomOpaque = (bytes) => crypto.randomBytes(bytes).toString("base64url");
const safeEqual = (left, right) => {
  const a = Buffer.from(left || "", "hex"), b = Buffer.from(right || "", "hex");
  return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
};

class ChatbotSessionStore {
  constructor(config, { now = () => Date.now() } = {}) { this.config = config; this.now = now; this.sessions = new Map(); }
  cleanup() {
    const now = this.now();
    for (const [id, session] of this.sessions) if (now - session.lastSeenAt > this.config.idleTtlMs || now - session.createdAt > this.config.absoluteTtlMs) this.sessions.delete(id);
  }
  create() {
    this.cleanup();
    if (this.sessions.size >= this.config.maxSessions) throw new ChatSessionError("SESSION_CAPACITY_REACHED", "Chatbot đang bận, vui lòng thử lại", 429);
    const id = randomOpaque(18), ownerToken = randomOpaque(32), now = this.now();
    const session = { id, ownerHash: digest(ownerToken), createdAt: now, lastSeenAt: now, turn: 0, draftAnswers: {}, lastProductIds: [], finderContext: null, seenMessages: new Map() };
    this.sessions.set(id, session);
    return { session, ownerToken, created: true };
  }
  get(id, ownerToken, { allowTurnLimit = false } = {}) {
    this.cleanup();
    const session = this.sessions.get(id);
    if (!session) throw new ChatSessionError("SESSION_EXPIRED", "Phiên trò chuyện đã hết hạn");
    if (!ownerToken || !safeEqual(session.ownerHash, digest(ownerToken))) throw new ChatSessionError("SESSION_OWNERSHIP_MISMATCH", "Không thể xác minh quyền sở hữu phiên");
    if (!allowTurnLimit && session.turn >= this.config.maxTurns) throw new ChatSessionError("SESSION_TURN_LIMIT", "Phiên đã đạt giới hạn 12 lượt");
    session.lastSeenAt = this.now();
    return { session, ownerToken: null, created: false };
  }
  acquire(id, ownerToken) { return id ? this.get(id, ownerToken) : this.create(); }
  remember(session, clientMessageId, response) {
    session.turn += 1; session.lastSeenAt = this.now();
    session.seenMessages.set(clientMessageId, { at: this.now(), response });
    for (const [key, item] of session.seenMessages) if (this.now() - item.at > this.config.duplicateTtlMs) session.seenMessages.delete(key);
  }
  duplicate(session, clientMessageId) { return session.seenMessages.get(clientMessageId)?.response || null; }
  reset(id, ownerToken) {
    const { session } = this.get(id, ownerToken, { allowTurnLimit: true }); this.sessions.delete(session.id); return this.create();
  }
}

module.exports = { ChatSessionError, ChatbotSessionStore };
