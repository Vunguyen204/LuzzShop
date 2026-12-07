import FinderRadarComparison from "./FinderRadarComparison";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getPaddleRecommendations } from "../../api/paddleFinderApi";
import { trackRecommendationEvent } from "../../api/recommendationAnalyticsApi";
import PaddleFinderQuestion from "../../components/paddleFinderQuestion";
import PaddleRecommendationCard from "../../components/paddleRecommendationCard";
import FinderAdvisor from "../../components/finderAdvisor";
import HistoryActions from "../../components/historyActions";
import OutlineIcon from "../../components/header/OutlineIcon";
import { nextHistoryAttempt } from "../../config/historyAttempt";
import { FINDER_DEFAULT_ANSWERS, FINDER_QUESTIONS, answerSummary, buildFinderPayload, nextFinderStep, preserveBackendOrder, previousFinderStep, validateFinderStep } from "../../config/paddleFinder";
import { clickedEvent, createAnalyticsId, createFinderJourney, nextFinderRun, startedEvent } from "../../config/recommendationAnalytics";
import "./style.scss";

const cloneDefaults = () => ({ ...FINDER_DEFAULT_ANSWERS });
const introBenefits = [
  ["quality", "Thông số đáng tin cậy", "Dựa trên dữ liệu sản phẩm đã xác minh."],
  ["paddle", "Tư vấn cá nhân hóa", "Phù hợp với nhu cầu và phong cách chơi."],
  ["bag", "Đúng ngân sách", "Chỉ đề xuất sản phẩm trong mức giá đã chọn."],
];
const resultSummaryLabels = {
  skill_level: "Trình độ",
  play_style: "Lối chơi",
  sport_background: "Nền tảng",
  primary_priority: "Ưu tiên",
  weight_preference: "Trọng lượng",
  budget_vnd: "Ngân sách",
};

function PaddleFinderPage() {
  const [view, setView] = useState("intro");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(cloneDefaults);
  const [validationError, setValidationError] = useState("");
  const [response, setResponse] = useState(null);
  const [requestError, setRequestError] = useState("");
  const [loading, setLoading] = useState(false);
  const requestRef = useRef({ id: 0, controller: null });
  const trackingRef = useRef(null);
  const historyAttempt = useRef(null);
  const clickIdsRef = useRef(new Map());
  const workspacePanel = useRef(null);

  useEffect(() => () => requestRef.current.controller?.abort(), []);

  useEffect(() => {
    if (view !== "wizard") return;
    const heading = workspacePanel.current?.querySelector("[data-finder-step-heading]");
    if (!heading) return;
    heading.focus({ preventScroll: true });
    const headerBottom = document.querySelector(".store-header__compact")?.getBoundingClientRect().bottom ?? 0;
    const { top, bottom } = heading.getBoundingClientRect();
    if (top < headerBottom + 12 || bottom > window.innerHeight) {
      heading.scrollIntoView({ block: "start" });
    }
  }, [step, view]);

  const beginTracking = (sameJourney = false) => {
    historyAttempt.current = null;
    const tracking = sameJourney && trackingRef.current ? nextFinderRun(trackingRef.current) : createFinderJourney();
    trackingRef.current = tracking;
    void trackRecommendationEvent(startedEvent(tracking)).catch(() => undefined);
    return tracking;
  };
  const start = () => {
    if (trackingRef.current) return;
    beginTracking(false);
    setView("wizard");
    setStep(0);
    setValidationError("");
    setRequestError("");
  };
  const reset = () => { requestRef.current.controller?.abort(); beginTracking(false); clickIdsRef.current.clear(); setAnswers(cloneDefaults()); setResponse(null); setRequestError(""); setStep(0); setView("wizard"); };
  const updateAnswer = (value) => { setAnswers((current) => ({ ...current, [FINDER_QUESTIONS[step].key]: value })); setValidationError(""); };
  const goNext = () => { const error = validateFinderStep(step, answers); if (error) return setValidationError(error); setValidationError(""); setStep(nextFinderStep(step)); };
  const goBack = () => { setValidationError(""); setStep(previousFinderStep(step)); };

  const submit = async () => {
    if (requestRef.current.controller) return;
    const controller = new AbortController();
    const requestId = requestRef.current.id + 1;
    requestRef.current = { id: requestId, controller };
    setLoading(true); setRequestError("");
    try {
      let tracking = trackingRef.current;
      if (!tracking) tracking = beginTracking(false);
      else if (tracking.completed) tracking = beginTracking(true);
      const payload = buildFinderPayload(answers);
      const previousAttempt = historyAttempt.current;
      historyAttempt.current = nextHistoryAttempt(previousAttempt, payload, createAnalyticsId);
      if (previousAttempt && previousAttempt !== historyAttempt.current) {
        const editedAttempt = historyAttempt.current;
        tracking = beginTracking(true);
        historyAttempt.current = editedAttempt;
      }
      const data = await getPaddleRecommendations({ ...payload, tracking: { recommendation_id: tracking.recommendation_id, run_id: tracking.run_id } }, { signal: controller.signal, historyKey: historyAttempt.current.key });
      if (requestRef.current.id !== requestId) return;
      if (trackingRef.current?.run_id === tracking.run_id) trackingRef.current.completed = true;
      setResponse({ ...data, results: preserveBackendOrder(data.results) });
      setView("results");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      if (error.code === "ERR_CANCELED" || requestRef.current.id !== requestId) return;
      setRequestError(error.response?.data?.error?.message || (error.code === "ECONNABORTED" ? "Yêu cầu đã quá thời gian chờ. Vui lòng thử lại." : "Không thể kết nối dịch vụ tư vấn lúc này."));
    } finally {
      if (requestRef.current.id === requestId) {
        requestRef.current.controller = null;
        setLoading(false);
      }
    }
  };

  const trackProductClick = (productId) => {
    const tracking = response?.analytics; if (!tracking?.run_id) return;
    const key = `${tracking.run_id}:${productId}`;
    if (!clickIdsRef.current.has(key)) clickIdsRef.current.set(key, createAnalyticsId());
    void trackRecommendationEvent(clickedEvent(tracking, productId, clickIdsRef.current.get(key))).catch(() => undefined);
  };

  const editAnswers = () => { setView("wizard"); setStep(FINDER_QUESTIONS.length); setRequestError(""); };
  const summary = answerSummary(answers);
  const reviewing = step === FINDER_QUESTIONS.length;
  const progress = Math.round(Math.min(step + 1, FINDER_QUESTIONS.length) / FINDER_QUESTIONS.length * 100);
  const needsPreferences = response?.empty_result?.code === "INSUFFICIENT_PREFERENCES";
  const currentStepIncomplete = step < FINDER_QUESTIONS.length && Boolean(validateFinderStep(step, answers));
  const heroPaddles = [
    "/images/paddle-finder/joola-perseus-red.webp",
    "/images/paddle-finder/sypik-triton-sparkline.webp",
    "/images/paddle-finder/joola-agassi-blue.webp",
  ];

  return (
    <div className="paddle-finder-page">
      {view === "intro" && <section className="finder-intro">
        <div className="finder-intro__inner">
          <div className="finder-intro__copy">
            <p className="finder-intro__note">Chọn vợt dễ hơn cùng LuzzShop</p>
            <h1>Tìm cây vợt phù hợp với bạn</h1>
            <p>Khám phá những cây vợt Pickleball phù hợp với trình độ, phong cách chơi và ngân sách của bạn chỉ qua 6 câu hỏi.</p>
            <button type="button" onClick={start}>Bắt đầu tư vấn <OutlineIcon name="arrow" /></button>
            <ul>
              <li><i className="fa-regular fa-clock" aria-hidden="true" /> Khoảng 2 phút</li>
              <li><i className="fa-regular fa-user" aria-hidden="true" /> Không cần đăng nhập</li>
              <li><i className="fa-solid fa-shield-halved" aria-hidden="true" /> Thông số đã xác minh</li>
            </ul>
          </div>
          <div className="finder-intro__visual">
            <span className="finder-intro__court-line" aria-hidden="true" />
            {heroPaddles.map((src, index) => (
              <img key={src} className={`finder-intro__product finder-intro__product--${index + 1}`} src={src} alt="" />
            ))}
            <div className="finder-intro__count"><strong>6</strong> <span>câu hỏi ngắn</span></div>
          </div>
        </div>
        <div className="finder-intro__benefits">
          {introBenefits.map(([icon, title, description]) => (
            <article key={icon}>
              <span className="finder-intro__benefit-icon"><OutlineIcon name={icon} /></span>
              <div><h2>{title}</h2><p>{description}</p></div>
            </article>
          ))}
        </div>
      </section>}

      {view === "wizard" && <section className="finder-workspace">
        <aside className="finder-progress" aria-label="Tiến độ khảo sát">
          <div className="finder-progress__headline">
            <p>{reviewing ? "Kiểm tra lựa chọn" : `Câu ${step + 1} trên ${FINDER_QUESTIONS.length}`}</p>
            <strong>{reviewing ? "Hoàn tất" : `${progress}%`}</strong>
          </div>
          <div className="finder-progress__track" aria-hidden="true"><i style={{ "--finder-progress": `${progress}%` }} /></div>
          <ol>
            {FINDER_QUESTIONS.map((question, index) => (
              <li key={question.key} className={index === step ? "is-current" : index < step ? "is-done" : ""}
                aria-current={index === step ? "step" : undefined}
                aria-label={`Câu ${index + 1}. ${question.title}${index < step ? " Đã hoàn thành." : ""}`}>
                <span aria-hidden="true">{index < step ? <i className="fa-solid fa-check" /> : index + 1}</span>
                <b>{question.title}</b>
              </li>
            ))}
          </ol>
        </aside>
        <div className="finder-workspace__panel" ref={workspacePanel}>
          {!reviewing ? (
            <PaddleFinderQuestion question={FINDER_QUESTIONS[step]} value={answers[FINDER_QUESTIONS[step].key]}
              onChange={updateAnswer} error={validationError} />
          ) : (
            <div className="finder-review">
              <div className="finder-review__heading">
                <span><OutlineIcon name="quality" /></span>
                <div>
                  <h2 tabIndex={-1} data-finder-step-heading>Lựa chọn của bạn</h2>
                  <p>Kiểm tra lại trước khi xem những cây vợt phù hợp.</p>
                </div>
              </div>
              <dl>
                {summary.map((item, index) => (
                  <div className="finder-review__item" key={item.key}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                    <dd className="finder-review__edit">
                      <button type="button" onClick={() => setStep(index)} disabled={loading} aria-label={`Sửa ${item.label}`}>
                        <i className="fa-regular fa-pen-to-square" aria-hidden="true" /> Sửa
                      </button>
                    </dd>
                  </div>
                ))}
              </dl>
              {requestError && <div className="finder-request-error" role="alert"><strong>Chưa nhận được kết quả</strong><p>{requestError}</p></div>}
            </div>
          )}
          <div className="finder-workspace__actions">
            {step > 0 && (
              <button className="is-secondary" type="button" onClick={goBack} disabled={loading}>
                <OutlineIcon name="arrow" /> Quay lại
              </button>
            )}
            <button type="button" onClick={reviewing ? submit : goNext} disabled={loading || currentStepIncomplete} aria-busy={loading}>
              {loading ? <><span className="finder-spinner" aria-hidden="true" /> Đang tìm lựa chọn phù hợp…</>
                : !reviewing ? <>Tiếp tục <OutlineIcon name="arrow" /></>
                  : requestError ? "Thử lại" : "Xem gợi ý phù hợp"}
            </button>
          </div>
        </div>
      </section>}

      {view === "results" && <section className="finder-results">
        <header className="finder-results__header">
          <div>
            <p>Gợi ý dành riêng cho bạn</p>
            <h1>{response?.results?.length ? `${response.results.length} cây vợt đáng cân nhắc` : needsPreferences ? "Cần thêm ưu tiên để tư vấn" : "Chưa có lựa chọn đáp ứng đủ điều kiện"}</h1>
            <span>Điểm phù hợp giúp bạn so sánh mức độ đáp ứng nhu cầu đã chọn, không phải xác suất.</span>
          </div>
          <div className="finder-results__actions">
            <button type="button" onClick={editAnswers}><i className="fa-regular fa-pen-to-square" aria-hidden="true" /> Chỉnh lựa chọn</button>
            <button type="button" className="is-secondary" onClick={reset}>Khảo sát lại</button>
          </div>
        </header>
        <ul className="finder-summary" aria-label="Lựa chọn tư vấn">
          {summary.map((item) => <li key={item.key}><b>{resultSummaryLabels[item.key]}</b> <span>{item.value}</span></li>)}
        </ul>
        {response?.results?.length > 0 ? (
          <div className="finder-results__list">
            {response.results.map((item, index, list) => {
              const score = item.suitability?.score;
              const equivalentScore = Number.isFinite(score) &&
                (list[index - 1]?.suitability?.score === score || list[index + 1]?.suitability?.score === score);
              return <PaddleRecommendationCard key={item.product_id} recommendation={item} onProductClick={trackProductClick} equivalentScore={equivalentScore} resultsLayout />;
            })}
          </div>
        ) : (
          <div className="finder-empty">
            <div className="finder-empty__icon"><OutlineIcon name="search" /></div>
            <h2>{response?.empty_result?.message || "Hiện chưa có vợt đáp ứng ngân sách và điều kiện tư vấn của bạn."}</h2>
            {!needsPreferences && <p>Hãy thử điều chỉnh ngân sách hoặc một vài lựa chọn để xem thêm sản phẩm phù hợp.</p>}
            <div className="finder-results__actions">
              <button type="button" onClick={editAnswers}>{needsPreferences ? "Bổ sung ưu tiên" : "Chỉnh ngân sách hoặc nhu cầu"}</button>
              <button type="button" className="is-secondary" onClick={reset}>Khảo sát lại</button>
              <Link to="/category/vot-pickleball">Xem danh mục vợt</Link>
            </div>
          </div>
        )}
        {response?.limitations?.length > 0 && (
          <footer className="finder-results__limitations">
            <strong>Lưu ý khi tham khảo</strong>
            <p>Gợi ý dựa trên nhu cầu bạn đã chọn và những thông số sản phẩm hiện có. Hãy xem chi tiết sản phẩm hoặc thử cầm vợt thực tế trước khi quyết định.</p>
            <ul>{response.limitations.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
          </footer>
        )}
        {response?.results?.length > 1 && <FinderRadarComparison key={"compare-" + response.context_fingerprint} results={response.results} />}
        <HistoryActions key={response?.history_id} id={response?.history_id} />
        <FinderAdvisor key={response?.context_fingerprint} answers={buildFinderPayload(answers).answers} recommendation={response} onRefresh={submit} />
      </section>}
    </div>
  );
}

export default PaddleFinderPage;
