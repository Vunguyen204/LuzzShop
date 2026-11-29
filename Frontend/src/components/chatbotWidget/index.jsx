import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { sendChatbotMessage, resetChatbotSession } from "../../api/chatbotApi";
import { trackRecommendationEvent } from "../../api/recommendationAnalyticsApi";
import { assetUrl } from "../../config/api";
import { formatVnd } from "../../config/paddleFinder";
import { CHATBOT_QUICK_REPLIES, CHATBOT_UI_ENABLED, canSubmitChat, chatbotErrorMessage, clearChatSession, finderProgress, nextChatView, normalizeSuggestions, readChatSession, safeProductPath, writeChatSession } from "../../config/chatbot";
import { clickedEvent, createAnalyticsId } from "../../config/recommendationAnalytics";
import HistoryActions from "../historyActions";
import "./style.scss";

const hiddenPaths = ["/checkout", "/login", "/register"];
const newMessageId = () => globalThis.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(16).slice(2)}`;

function ChatbotWidget() {
  const location = useLocation();
  const [view, setView] = useState("closed");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [session, setSession] = useState(readChatSession);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null), endRef = useRef(null), controllerRef = useRef(null);
  const clickIdsRef = useRef(new Map());

  useEffect(() => () => controllerRef.current?.abort(), []);
  useEffect(() => { if (view === "open") inputRef.current?.focus(); }, [view]);
  useEffect(() => { if (view === "open") endRef.current?.scrollIntoView({ block: "nearest" }); }, [messages, loading, view]);
  useEffect(() => {
    const onKey = (event) => { if (event.key === "Escape" && view === "open") setView("minimized"); };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [view]);

  if (!CHATBOT_UI_ENABLED || hiddenPaths.some((path) => location.pathname.startsWith(path))) return null;

  const applySession = (response) => {
    const next = response?.session;
    if (!next?.id) return;
    const credentials = { sessionId: next.id, ownerToken: next.owner_token || session.ownerToken };
    setSession(credentials); if (credentials.ownerToken) writeChatSession(credentials);
  };
  const send = async (text, retryId) => {
    const message = String(text || "").trim(); if (!canSubmitChat(message, loading)) return;
    const userMessage = { id: newMessageId(), role: "user", text: message };
    if (!retryId) setMessages((current) => [...current, userMessage]);
    setDraft(""); setError(null); setLoading(true);
    const messageId = retryId || createAnalyticsId();
    const controller = new AbortController(); controllerRef.current = controller;
    try {
      const response = await sendChatbotMessage({ session_id: session.sessionId || undefined, message, client_message_id: messageId }, { ownerToken: session.ownerToken, signal: controller.signal });
      applySession(response);
      setMessages((current) => [...current, { id: newMessageId(), role: "assistant", text: response.reply?.text || "Chưa có nội dung phản hồi.", response }]);
    } catch (requestError) {
      if (requestError.code === "ERR_CANCELED") return;
      const safe = chatbotErrorMessage(requestError); setError({ ...safe, retryText: message, messageId });
      if (["SESSION_EXPIRED", "SESSION_OWNERSHIP_MISMATCH"].includes(safe.code)) { clearChatSession(); setSession({ sessionId: null, ownerToken: null }); }
    } finally { setLoading(false); controllerRef.current = null; }
  };
  const reset = async () => {
    if (!window.confirm("Bắt đầu lại và xóa nội dung hội thoại hiện tại?")) return;
    controllerRef.current?.abort(); setLoading(true); setError(null);
    try {
      if (session.sessionId && session.ownerToken) {
        const response = await resetChatbotSession(session.sessionId, { ownerToken: session.ownerToken });
        const credentials = { sessionId: response.session.id, ownerToken: response.session.owner_token }; setSession(credentials); writeChatSession(credentials);
      } else { clearChatSession(); setSession({ sessionId: null, ownerToken: null }); }
      setMessages([]); setDraft("");
    } catch (requestError) {
      const safe = chatbotErrorMessage(requestError); setError(safe);
      if (["SESSION_EXPIRED", "SESSION_OWNERSHIP_MISMATCH"].includes(safe.code)) { clearChatSession(); setSession({ sessionId: null, ownerToken: null }); setMessages([]); }
    } finally { setLoading(false); }
  };
  const submit = (event) => { event.preventDefault(); send(draft); };
  const trackProductClick = (analytics, productId) => {
    if (!analytics?.run_id) return;
    const key = `${analytics.run_id}:${productId}`;
    if (!clickIdsRef.current.has(key)) clickIdsRef.current.set(key, createAnalyticsId());
    void trackRecommendationEvent(clickedEvent(analytics, productId, clickIdsRef.current.get(key))).catch(() => undefined);
  };

  return <div className={`chatbot-widget chatbot-widget--${view}`}>
    {view === "open" && <section className="chatbot-panel" aria-label="Trợ lý LuzzShop" aria-live="polite">
      <header className="chatbot-panel__header"><div><span aria-hidden="true"><i className="fa-solid fa-table-tennis-paddle-ball" /></span><div><strong>Trợ lý LuzzShop</strong><small>Thông tin từ dữ liệu cửa hàng</small></div></div><nav aria-label="Điều khiển cửa sổ chat"><button type="button" onClick={reset} aria-label="Bắt đầu lại hội thoại" disabled={loading}><i className="fa-solid fa-rotate-left" /></button><button type="button" onClick={() => setView(nextChatView("minimize"))} aria-label="Thu nhỏ"><i className="fa-solid fa-minus" /></button><button type="button" onClick={() => setView(nextChatView("close"))} aria-label="Đóng"><i className="fa-solid fa-xmark" /></button></nav></header>
      <div className="chatbot-panel__body">
        {!messages.length && <div className="chatbot-empty"><strong>Bạn đang cần tìm gì?</strong><p>Hỏi về sản phẩm, giá, tồn kho hoặc để tôi hỗ trợ thu thập nhu cầu chọn vợt.</p><div>{CHATBOT_QUICK_REPLIES.map((item) => <button type="button" key={item} onClick={() => send(item)}>{item}</button>)}</div></div>}
        {messages.map((message) => <ChatMessage key={message.id} message={message} onSuggestion={send} onProductClick={trackProductClick} />)}
        {loading && <div className="chatbot-typing" role="status"><span /><span /><span /><em>Đang đối chiếu dữ liệu…</em></div>}
        {error && <div className="chatbot-error" role="alert"><p>{error.message}</p>{error.retryText && error.code !== "CHATBOT_DISABLED" && <button type="button" onClick={() => send(error.retryText, error.messageId)} disabled={loading}>Thử lại</button>}</div>}
        <div ref={endRef} />
      </div>
      <form className="chatbot-composer" onSubmit={submit}><label htmlFor="chatbot-message" className="sr-only">Nhập câu hỏi</label><textarea id="chatbot-message" ref={inputRef} rows="1" maxLength="500" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submit(event); } }} placeholder="Hỏi về sản phẩm hoặc chọn vợt…" disabled={loading} /><button type="submit" disabled={!canSubmitChat(draft, loading)} aria-label="Gửi tin nhắn"><i className="fa-solid fa-paper-plane" /></button></form>
      <p className="chatbot-panel__notice">Không chia sẻ thông tin đơn hàng, thanh toán hoặc dữ liệu cá nhân.</p>
    </section>}
    {view === "minimized" && <button type="button" className="chatbot-minimized" onClick={() => setView(nextChatView("open"))}><i className="fa-solid fa-table-tennis-paddle-ball" /><span><strong>Trợ lý LuzzShop</strong><small>Tiếp tục hội thoại</small></span><i className="fa-solid fa-chevron-up" /></button>}
    <button type="button" className="chatbot-launcher" onClick={() => setView(nextChatView("open"))} aria-label={view === "closed" ? "Mở trợ lý LuzzShop" : "Mở lại trợ lý LuzzShop"}><i className="fa-solid fa-comments" /><span>Hỏi LuzzShop</span></button>
  </div>;
}

function ChatMessage({ message, onSuggestion, onProductClick }) {
  if (message.role === "user") return <div className="chat-message chat-message--user"><p>{message.text}</p></div>;
  const response = message.response || {}, progress = finderProgress(response), suggestions = normalizeSuggestions(response.suggested_questions);
  return <div className="chat-message chat-message--assistant">
    <p>{message.text}</p>
    {progress && <div className="chat-progress" aria-label={`Đã có ${progress.completed} trên ${progress.total} tiêu chí`}><div><span>Tiêu chí chọn vợt</span><strong>{progress.completed}/{progress.total}</strong></div><i><b style={{ width: `${progress.completed / progress.total * 100}%` }} /></i></div>}
    {response.products?.length > 0 && <div className="chat-products">{response.products.map((product) => <Link to={safeProductPath(product)} key={product.product_id} onClick={() => onProductClick(response.analytics, product.product_id)}><img src={assetUrl(product.image_url, "/images/no-image.png")} alt="" /><span><strong>{product.name}</strong><b>{formatVnd(product.price)}</b><small>{product.total_stock > 0 ? `Còn ${product.total_stock} sản phẩm` : "Hết hàng"}</small></span></Link>)}</div>}
    {response.limitations?.length > 0 && <details className="chat-limitations"><summary>Giới hạn dữ liệu</summary><ul>{response.limitations.map((item) => <li key={item}>{item}</li>)}</ul></details>}
    <HistoryActions id={response.history_id} />
    {response.fallback && <small className="chat-fallback">Phản hồi an toàn được dùng vì dịch vụ nâng cao chưa sẵn sàng.</small>}
    {suggestions.length > 0 && <div className="chat-suggestions">{suggestions.map((item) => <button type="button" key={item.id || item.text} onClick={() => onSuggestion(item.text)}>{item.text}</button>)}</div>}
  </div>;
}

export default ChatbotWidget;
