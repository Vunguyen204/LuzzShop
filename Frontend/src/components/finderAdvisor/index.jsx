import { useEffect, useRef, useState } from "react";
import { askPaddleAdvisor } from "../../api/paddleFinderApi";
import { FINDER_ADVISOR_UI_ENABLED, chatbotErrorMessage, normalizeSuggestions } from "../../config/chatbot";
import { buildFinderPayload } from "../../config/paddleFinder";
import "./style.scss";

const STARTERS = ["Vì sao cây đầu tiên phù hợp?", "So sánh các lựa chọn đứng đầu", "Những dữ liệu nào còn thiếu?"];

function FinderAdvisor({ answers, recommendation, onRefresh }) {
  const [question, setQuestion] = useState("");
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const controllerRef = useRef(null), inputRef = useRef(null);
  useEffect(() => () => controllerRef.current?.abort(), []);
  if (!FINDER_ADVISOR_UI_ENABLED || !recommendation?.context_fingerprint || !recommendation?.results?.length) return null;

  const ask = async (value) => {
    const text = String(value || "").trim(); if (!text || loading) return;
    setQuestion(""); setError(null); setLoading(true); const controller = new AbortController(); controllerRef.current = controller;
    try {
      const payload = { question: text, ...buildFinderPayload(answers), context_fingerprint: recommendation.context_fingerprint };
      const response = await askPaddleAdvisor(payload, { signal: controller.signal });
      setEntries((current) => [...current, { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}`, question: text, response }]);
    } catch (requestError) {
      if (requestError.code === "ERR_CANCELED") return;
      setError({ ...chatbotErrorMessage(requestError), retryText: text });
    } finally { setLoading(false); controllerRef.current = null; }
  };
  const submit = (event) => { event.preventDefault(); ask(question); };
  return <section className="finder-advisor" aria-labelledby="finder-advisor-title">
    <header><div><span aria-hidden="true"><i className="fa-regular fa-comments" /></span><div><h2 id="finder-advisor-title">Hỏi thêm về kết quả</h2><p>Câu trả lời chỉ dùng kết quả và dữ liệu đã được Backend kiểm tra.</p></div></div><small>Không thay đổi điểm hoặc thứ hạng</small></header>
    {!entries.length && <div className="finder-advisor__starters">{STARTERS.map((item) => <button type="button" key={item} onClick={() => ask(item)} disabled={loading}>{item}</button>)}</div>}
    {entries.length > 0 && <div className="finder-advisor__history">{entries.map((entry) => <article key={entry.id}><p className="is-question">{entry.question}</p><div className="is-answer"><p>{entry.response.answer}</p>{entry.response.recommendations?.map((item) => <div className="finder-advisor__fallback-detail" key={item.product_id}><strong>Gợi ý #{item.rank}</strong>{item.reasons?.length > 0 && <ul>{item.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}{item.tradeoffs?.length > 0 && <p>Điểm cần cân nhắc: {item.tradeoffs.join("; ")}</p>}</div>)}{entry.response.limitations?.length > 0 && <ul>{entry.response.limitations.map((item) => <li key={item}>{item}</li>)}</ul>}{entry.response.mode === "TEMPLATE_FALLBACK" && <small>Đang dùng phản hồi an toàn từ dữ liệu hệ thống.</small>}<div>{normalizeSuggestions(entry.response.suggested_questions).map((item) => <button type="button" key={item.id || item.text} onClick={() => ask(item.text)}>{item.text}</button>)}</div></div></article>)}</div>}
    {loading && <p className="finder-advisor__loading" role="status"><span /> Đang đối chiếu lại kết quả hiện tại…</p>}
    {error && <div className="finder-advisor__error" role="alert"><p>{error.message}</p>{error.code === "CONTEXT_CHANGED" ? <button type="button" onClick={onRefresh}>Làm mới kết quả</button> : error.retryText && <button type="button" onClick={() => ask(error.retryText)}>Thử lại</button>}</div>}
    <form onSubmit={submit}><label htmlFor="finder-advisor-question" className="sr-only">Câu hỏi về kết quả tư vấn</label><input id="finder-advisor-question" ref={inputRef} maxLength="500" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ví dụ: Vì sao cây đầu tiên phù hợp?" disabled={loading} /><button type="submit" disabled={loading || !question.trim()}>Gửi câu hỏi</button></form>
  </section>;
}

export default FinderAdvisor;
