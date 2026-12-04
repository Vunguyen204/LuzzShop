import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { deleteHistory, getHistory, historyPath, isHistoryId, listHistory, rerunHistory, setHistorySaved } from "../../api/recommendationHistoryApi";
import { answerSummary, formatVnd } from "../../config/paddleFinder";
import { createAnalyticsId } from "../../config/recommendationAnalytics";
import PaddleRecommendationCard from "../../components/paddleRecommendationCard";
import AccountSidebar from "../profilePage/AccountSidebar";
import Breadcrumb from "../../components/breadcrumb";
import OutlineIcon from "../../components/header/OutlineIcon";
import { useStoreAccount } from "../../components/header/useStoreAccount";
import ProductImage from "../../components/productImage";
import ScoreEvidence from "../../components/paddleRecommendationCard/ScoreEvidence";
import "./style.scss";

const subscribe = (callback) => {
  window.addEventListener("storage", callback);
  window.addEventListener("authUpdated", callback);
  window.addEventListener("focus", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("authUpdated", callback);
    window.removeEventListener("focus", callback);
  };
};
const readToken = () => localStorage.getItem("token");
const sourceLabel = (source) => ({ CHATBOT: "Chatbot", FINDER: "Paddle Finder" }[source] || "Chưa rõ nguồn");
const dateLabel = (at) => at && Number.isFinite(Date.parse(at)) ? new Date(at).toLocaleString("vi-VN") : "Chưa có thời gian";
const knownNumber = (value) => typeof value === "number" && Number.isFinite(value);
const priceLabel = (value) => knownNumber(value) ? formatVnd(value) : "Chưa có dữ liệu giá";
const stockLabel = (value) => !knownNumber(value) ? "Chưa có dữ liệu tồn kho" : value > 0 ? `Còn ${value} sản phẩm` : "Hết hàng";
function StockStatus({ stock, discontinued }) {
  const status = discontinued ? "discontinued" : !knownNumber(stock) ? "unknown" : stock > 0 ? "available" : "sold-out";
  return <span className={`history-stock history-stock--${status}`}>{discontinued ? "Đã ngừng bán" : stockLabel(stock)}</span>;
}
const criterionLabels = {
  skill_level: "Trình độ", play_style: "Phong cách chơi", sport_background: "Nền tảng thể thao",
  primary_priority: "Ưu tiên", weight_preference: "Trọng lượng", budget_vnd: "Ngân sách",
};
const coverageLabel = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 2 });

const describeCriteria = (criteria = {}) => answerSummary(criteria ?? {}).map(({ key, value }) => ({
  key, label: criterionLabels[key],
  value: key === "budget_vnd" ? (knownNumber(criteria?.[key]) ? value : null)
    : criteria?.[key] && value !== "Chưa chọn" ? value : null,
}));

function SnapshotProduct({ item, current }) {
  const score = item.suitability?.score;
  const coverage = item.suitability?.scoring_coverage;
  return (
    <article className="history-product">
      <header>
        {item.image_url && <ProductImage src={item.image_url} alt="" loading="lazy" />}
        <div><span className="history-rank">Gợi ý {item.rank}</span><h3>{item.product_name}</h3></div>
        <div className="history-score">
          <strong>{knownNumber(score) ? `${score}/100` : "Chưa có điểm"}</strong>
          <small>{knownNumber(coverage) ? `Độ phủ chấm điểm ${coverageLabel.format(coverage)}` : "Chưa có độ phủ chấm điểm"}</small>
        </div>
      </header>
      <dl className="history-price">
        <div><dt>Khi tư vấn</dt><dd><strong>{priceLabel(item.price_at_recommendation)}</strong><StockStatus stock={item.stock_at_recommendation} /></dd></div>
        <div>
          <dt>Hiện tại</dt>
          {current ? <dd><strong>{priceLabel(current.price)}</strong><StockStatus stock={current.total_stock} discontinued={!current.active} /></dd>
            : <dd>Sản phẩm không còn trong danh mục</dd>}
        </div>
      </dl>
      {item.reasons?.length > 0 && <section><h4>Vì sao được đề xuất</h4><ul>{item.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></section>}
      {item.tradeoffs?.length > 0 && <section className="history-tradeoffs"><h4>Điểm cần cân nhắc</h4><ul>{item.tradeoffs.map((reason) => <li key={reason}>{reason}</li>)}</ul></section>}
      {(item.breakdown?.length > 0 || item.sources?.length > 0 || item.missing_specs?.length > 0) && (
        <details><summary>Thông số và minh chứng khi tư vấn</summary>
          <ScoreEvidence suitability={item.suitability ?? {}} quality={{}} breakdown={item.breakdown} sources={item.sources} missingSpecs={item.missing_specs} />
        </details>
      )}
      {current?.active && current.slug && <Link className="history-button history-button--primary" to={`/products/${encodeURIComponent(current.slug)}`}>Xem sản phẩm hiện tại</Link>}
    </article>
  );
}
function HistoryContent({ id, token }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const [params, setSearchParams] = useSearchParams();
  const rawPage = Number(params.get("page"));
  const page = !id && Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 1000 ? rawPage : 1;
  const saved = !id && params.get("saved") === "true";
  const [refresh, setRefresh] = useState(0);
  const [state, setState] = useState(null);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [unsavedResult, setUnsavedResult] = useState(null);
  const pending = useRef(false);
  const rerunKey = useRef(null);
  const viewKey = `${id || "list"}:${page}:${saved}:${refresh}`;
  const data = state?.key === viewKey ? state.data : null;
  const error = state?.key === viewKey ? state.error : null;

  useEffect(() => {
    if (id && !isHistoryId(id)) return undefined;
    const controller = new AbortController();
    const request = id ? getHistory(id, controller.signal) : listHistory(page, saved, controller.signal);
    request.then((result) => {
      if (!controller.signal.aborted && readToken() === token) setState({ key: viewKey, data: result });
    }).catch((err) => {
      if (!controller.signal.aborted && readToken() === token) setState({ key: viewKey, error: err.response?.status === 404 ? "Không tìm thấy lượt tư vấn này." : "Không thể tải lịch sử tư vấn." });
    });
    return () => controller.abort();
  }, [id, page, saved, token, viewKey]);

  const act = async (action) => {
    if (pending.current || readToken() !== token) return;
    if (action === "delete" && !window.confirm("Xóa lượt tư vấn này khỏi lịch sử của bạn?")) return;
    pending.current = true;
    setBusy(true);
    setActionError("");
    try {
      if (action === "save") {
        const result = await setHistorySaved(id, !data.saved);
        if (readToken() === token) setState({ key: viewKey, data: { ...data, ...result } });
      } else if (action === "delete") {
        await deleteHistory(id);
        if (readToken() === token) navigate(historyPath + search);
      } else {
        rerunKey.current ||= createAnalyticsId();
        const result = await rerunHistory(id, rerunKey.current);
        rerunKey.current = null;
        if (readToken() !== token) return;
        if (isHistoryId(result.history_id)) navigate(`${historyPath}/${result.history_id}${search}`);
        else setUnsavedResult(result);
      }
    } catch {
      if (readToken() === token) setActionError("Không thể thực hiện thao tác. Hãy thử lại.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const returnPath = historyPath + search;
  const updateList = (nextPage, nextSaved) => {
    setSearchParams({
      ...(nextPage > 1 ? { page: String(nextPage) } : {}),
      ...(nextSaved ? { saved: "true" } : {}),
    });
  };

  if (id && !isHistoryId(id)) return <p className="history-state" role="alert">Mã lượt tư vấn không hợp lệ.</p>;
  return (
    <>
      {id && <Link className="history-back" to={returnPath}>← Lịch sử tư vấn</Link>}
      {!id && (
        <div className="history-toolbar">
          <div className="history-tabs" aria-label="Lọc lịch sử" role="group">
            <button type="button" aria-pressed={!saved} onClick={() => updateList(1, false)}>Tất cả</button>
            <button type="button" aria-pressed={saved} onClick={() => updateList(1, true)}>Đã lưu</button>
          </div>
          <Link className="history-button history-button--primary" to="/paddle-finder">Bắt đầu tư vấn mới</Link>
        </div>
      )}
      {error && <div className="history-state"><p role="alert">{error}</p><button className="history-button" type="button" onClick={() => setRefresh((value) => value + 1)}>Thử lại</button></div>}
      {!data && !error && <p className="history-state" role="status">Đang tải lịch sử tư vấn…</p>}
      {data && !id && (
        <>
          {data.items.length > 0 ? (
            <ul className="history-list">
              {data.items.map((item) => {
                const criteria = describeCriteria(item.criteria).filter((criterion) => criterion.value !== null);
                return (
                  <li key={item.history_id}>
                    <header>
                      <span className="history-icon"><OutlineIcon name="history" /></span>
                      <div><h2>{sourceLabel(item.source)}</h2><p>{dateLabel(item.recommended_at)}</p></div>
                      {item.saved && <span className="history-bookmark"><OutlineIcon name="bookmark" /> Đã lưu</span>}
                    </header>
                    {criteria.length > 0 && <ul className="history-chips">{criteria.map(({ key, label, value }) =>
                      <li key={key}><strong>{label}:</strong> {value}</li>)}</ul>}
                    <Link className="history-button" to={`${historyPath}/${item.history_id}${search}`}>Xem kết quả <OutlineIcon name="arrow" /></Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="history-state">
              <OutlineIcon name={saved ? "bookmark" : "history"} />
              <p>{saved ? "Bạn chưa lưu kết quả tư vấn nào." : page === 1 ? "Bạn chưa có lịch sử tư vấn." : "Trang này không có lượt tư vấn."}</p>
            </div>
          )}
          {(page > 1 || data.has_more) && (
            <nav className="history-pagination" aria-label="Phân trang lịch sử">
              <button type="button" className="history-button" disabled={page <= 1} onClick={() => updateList(page - 1, saved)}>Trang trước</button>
              <span aria-current="page">Trang {page}</span>
              <button type="button" className="history-button" disabled={!data.has_more || page >= 1000} onClick={() => updateList(page + 1, saved)}>Trang sau</button>
            </nav>
          )}
        </>
      )}
      {data && id && (
        <>
          <div className="history-toolbar history-detail-meta">
            <p>{sourceLabel(data.source)} · {dateLabel(data.recommended_at)}</p>
            <div className="history-controls" aria-busy={busy}>
              <button type="button" className="history-button history-button--primary" disabled={busy} onClick={() => act("rerun")}>Tư vấn lại</button>
              <button type="button" className="history-button" disabled={busy} onClick={() => act("save")}>
                <OutlineIcon name="bookmark" /> {data.saved ? "Bỏ lưu" : "Lưu kết quả"}
              </button>
              <button type="button" className="history-button history-button--danger" disabled={busy} onClick={() => act("delete")}>Xóa lịch sử</button>
            </div>
          </div>
          {actionError && <p className="history-state" role="alert">{actionError}</p>}
          <h2>Tiêu chí tư vấn</h2>
          <dl className="history-criteria">{describeCriteria(data.criteria).map(({ key, label, value }) =>
            <div key={key}><dt>{label}</dt><dd>{value ?? "Chưa có dữ liệu"}</dd></div>)}</dl>
          <h2>Kết quả tại thời điểm tư vấn</h2>
          <p className="history-note">Điểm phù hợp phản ánh kết quả tại thời điểm tư vấn. Điểm này không phải xác suất hay đánh giá chất lượng tuyệt đối.</p>
          {data.snapshot.results.length ? data.snapshot.results.map((item) => (
            <SnapshotProduct key={item.product_id} item={item} current={data.current_products?.find((product) => product.product_id === item.product_id)} />
          )) : <p className="history-state">{data.snapshot.empty_result?.message || "Không có sản phẩm phù hợp."}</p>}
          {data.snapshot.limitations?.length > 0 && <details className="history-limitations"><summary>Giới hạn của kết quả</summary><ul>{data.snapshot.limitations.map((item) => <li key={item}>{item}</li>)}</ul></details>}
          {unsavedResult && (
            <section>
              <h2>Kết quả tư vấn lại</h2>
              <p>Kết quả mới chưa được ghi vào lịch sử.</p>
              {unsavedResult.results.length ? unsavedResult.results.map((item) => <PaddleRecommendationCard key={item.product_id} recommendation={item} resultsLayout />)
                : <p>{unsavedResult.empty_result?.message || "Không có sản phẩm phù hợp."}</p>}
            </section>
          )}
        </>
      )}
    </>
  );
}

export default function RecommendationHistoryPage() {
  const { id } = useParams();
  const token = useSyncExternalStore(subscribe, readToken);
  const user = useStoreAccount();
  return (
    <div className="profile-page recommendation-history">
      <Breadcrumb items={[{ label: "Tài khoản của tôi", to: "/profile" }, { label: "Lịch sử tư vấn", ...(id ? { to: historyPath } : {}) }, ...(id ? [{ label: "Chi tiết lượt tư vấn" }] : [])]} />
      <div className="profile-container">
        <h1>{id ? "Chi tiết lượt tư vấn" : "Lịch sử tư vấn"}</h1>
        <div className={user ? "profile-content" : undefined}>
          {user && <AccountSidebar user={user} section="history" />}
          <div className="history-content">
            {!id && <p className="history-description">Xem lại các kết quả tư vấn chọn vợt của bạn.</p>}
            {token ? <HistoryContent key={`${token}:${id || "list"}`} id={id} token={token} /> : <p className="history-state"><Link to="/login">Đăng nhập</Link> để xem lịch sử tư vấn của bạn.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
