import { useEffect, useRef, useState } from "react";
import { askPaddleAdvisor } from "../../api/paddleFinderApi";
import { FINDER_ADVISOR_UI_ENABLED, chatbotErrorMessage, normalizeSuggestions } from "../../config/chatbot";
import { buildFinderPayload } from "../../config/paddleFinder";
import "./style.scss";

const QUESTION_LIMIT = 500;
const STARTERS = ["Vì sao cây đầu tiên phù hợp?", "So sánh các lựa chọn đứng đầu", "Những dữ liệu nào còn thiếu?"];

function QuestionChips({ questions, onAsk, disabled, label }) {
  return (
    <ul className="finder-advisor__chips" aria-label={label}>
      {questions.map((item) => (
        <li key={item.id || item.text}>
          <button type="button" onClick={() => onAsk(item.text)} disabled={disabled}>{item.text}</button>
        </li>
      ))}
    </ul>
  );
}

function AdvisorResponse({ entry, onAsk, disabled }) {
  const { response } = entry;
  const suggestions = normalizeSuggestions(response.suggested_questions);
  return (
    <article>
      <p className="is-question">{entry.question}</p>
      <div className="is-answer">
        <span className="finder-advisor__answer-icon" aria-hidden="true"><i className="fa-regular fa-comments" /></span>
        <div className="finder-advisor__answer-copy">
          <p>{response.answer}</p>
          {response.recommendations?.map((item) => (
            <div className="finder-advisor__fallback-detail" key={item.product_id}>
              <strong>Gợi ý #{item.rank}</strong>
              {item.reasons?.length > 0 && <ul>{item.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
              {item.tradeoffs?.length > 0 && <p>Điểm cần cân nhắc: {item.tradeoffs.join("; ")}</p>}
            </div>
          ))}
          {response.limitations?.length > 0 && <ul>{response.limitations.map((item) => <li key={item}>{item}</li>)}</ul>}
          {response.mode === "TEMPLATE_FALLBACK" && <small>Đang dùng phản hồi an toàn từ dữ liệu hệ thống.</small>}
        </div>
      </div>
      {suggestions.length > 0 && <QuestionChips questions={suggestions} onAsk={onAsk} disabled={disabled} label="Câu hỏi tiếp theo" />}
    </article>
  );
}

export default function FinderAdvisor({ answers, recommendation, onRefresh }) {
  const [question, setQuestion] = useState("");
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const controllerRef = useRef(null);

  useEffect(() => () => controllerRef.current?.abort(), []);
  if (!FINDER_ADVISOR_UI_ENABLED || !recommendation?.context_fingerprint || !recommendation?.results?.length) return null;

  const contextChanged = error?.code === "CONTEXT_CHANGED";
  const disabled = loading || contextChanged;

  async function ask(value) {
    const text = String(value || "").trim();
    if (!text || text.length > QUESTION_LIMIT || controllerRef.current || contextChanged) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setError(null);
    setLoading(true);

    try {
      const payload = { question: text, ...buildFinderPayload(answers), context_fingerprint: recommendation.context_fingerprint };
      const response = await askPaddleAdvisor(payload, { signal: controller.signal });
      setEntries((current) => [...current, { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}`, question: text, response }]);
      setQuestion("");
    } catch (requestError) {
      if (requestError.code === "ERR_CANCELED") return;
      setQuestion(text);
      setError({ ...chatbotErrorMessage(requestError), retryText: text });
    } finally {
      controllerRef.current = null;
      setLoading(false);
    }
  }

  return (
    <section className="finder-advisor" aria-labelledby="finder-advisor-title">
      <header>
        <div>
          <span aria-hidden="true"><i className="fa-regular fa-comments" /></span>
          <div>
            <h2 id="finder-advisor-title">Trợ lý tư vấn LuzzShop</h2>
            <p>Giúp bạn hiểu rõ hơn về những cây vợt được đề xuất.</p>
          </div>
        </div>
        <small>Không thay đổi điểm hoặc thứ hạng</small>
      </header>
      {!entries.length && (
        <QuestionChips questions={normalizeSuggestions(STARTERS)} onAsk={ask} disabled={disabled} label="Câu hỏi gợi ý" />
      )}
      <div className="finder-advisor__history" aria-live="polite">
        {entries.map((entry) => <AdvisorResponse key={entry.id} entry={entry} onAsk={ask} disabled={disabled} />)}
      </div>
      {loading && <p className="finder-advisor__loading" role="status"><span aria-hidden="true" /> Đang đối chiếu lại kết quả hiện tại…</p>}
      {error && (
        <div className="finder-advisor__error">
          <p role="alert">{error.message}</p>
          {contextChanged ? (
            <button type="button" onClick={onRefresh}>Làm mới kết quả</button>
          ) : (
            <button type="button" onClick={() => ask(error.retryText)}>Thử lại</button>
          )}
        </div>
      )}
      <form onSubmit={(event) => { event.preventDefault(); void ask(question); }}>
        <div className="finder-advisor__input">
          <label htmlFor="finder-advisor-question" className="sr-only">Câu hỏi về kết quả tư vấn</label>
          <input id="finder-advisor-question" maxLength={QUESTION_LIMIT} value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Nhập câu hỏi về kết quả tư vấn..." disabled={disabled}
            aria-describedby="finder-advisor-count" />
          <small id="finder-advisor-count">{question.length}/{QUESTION_LIMIT}</small>
        </div>
        <button type="submit" disabled={disabled || !question.trim()} aria-busy={loading}>
          <i className="fa-solid fa-paper-plane" aria-hidden="true" /> Gửi câu hỏi
        </button>
      </form>
    </section>
  );
}
