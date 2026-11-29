import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { deleteHistory, getHistory, historyPath, isHistoryId, listHistory, rerunHistory, setHistorySaved } from "../../api/recommendationHistoryApi";
import { answerSummary, formatPercent, formatVnd } from "../../config/paddleFinder";
import { createAnalyticsId } from "../../config/recommendationAnalytics";
import PaddleRecommendationCard from "../../components/paddleRecommendationCard";
import "./style.scss";

const subscribe = (callback) => {
  window.addEventListener("storage", callback);
  window.addEventListener("focus", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("focus", callback);
  };
};
const readToken = () => localStorage.getItem("token");
const sourceLabel = (source) => source === "CHATBOT" ? "Chatbot" : "Paddle Finder";
const dateLabel = (at) => new Date(at).toLocaleString("vi-VN");

function SnapshotProduct({ item, current }) {
  return <article className="history-product">
    <h3>#{item.rank} · {item.product_name}</h3>
    <p>Điểm phù hợp: {item.suitability?.score ?? "—"} · Độ phủ: {item.suitability?.scoring_coverage == null ? "—" : formatPercent(item.suitability.scoring_coverage)}</p>
    <dl className="history-price">
      <div><dt>Khi tư vấn</dt><dd>{formatVnd(item.price_at_recommendation)} · Tồn kho {item.stock_at_recommendation ?? "—"}</dd></div>
      <div><dt>Hiện tại</dt><dd>{!current ? "Sản phẩm không còn trong danh mục" : !current.active ? "Đã ngừng bán" : `${formatVnd(current.price)} · ${current.total_stock > 0 ? `Còn ${current.total_stock}` : "Hết hàng"}`}</dd></div>
    </dl>
    {item.reasons?.length > 0 && <><h4>Lý do đề xuất</h4><ul>{item.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></>}
    {item.tradeoffs?.length > 0 && <><h4>Điểm cần cân nhắc</h4><ul>{item.tradeoffs.map((reason) => <li key={reason}>{reason}</li>)}</ul></>}
    {current?.active && current.slug && <Link to={`/products/${encodeURIComponent(current.slug)}`}>Xem sản phẩm hiện tại</Link>}
  </article>;
}

function HistoryContent({ id, token }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [saved, setSaved] = useState(false);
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
        if (readToken() === token) navigate(historyPath);
      } else {
        rerunKey.current ||= createAnalyticsId();
        const result = await rerunHistory(id, rerunKey.current);
        rerunKey.current = null;
        if (readToken() !== token) return;
        if (isHistoryId(result.history_id)) navigate(`${historyPath}/${result.history_id}`);
        else setUnsavedResult(result);
      }
    } catch {
      if (readToken() === token) setActionError("Không thể thực hiện thao tác. Hãy thử lại.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  if (id && !isHistoryId(id)) return <p role="alert">Mã lượt tư vấn không hợp lệ.</p>;
  return <>
    <div className="history-nav">
      <Link to={id ? historyPath : "/profile"}>{id ? "← Lịch sử tư vấn" : "← Tài khoản của tôi"}</Link>
      {!id && <label><input type="checkbox" checked={saved} onChange={(event) => { setPage(1); setSaved(event.target.checked); }} /> Chỉ xem kết quả đã lưu</label>}
    </div>
    {error && <div role="alert">{error} <button onClick={() => setRefresh((value) => value + 1)}>Thử lại</button></div>}
    {!data && !error && <p role="status">Đang tải lịch sử tư vấn…</p>}
    {data && !id && <>
      {data.items.length ? <ul className="history-list">{data.items.map((item) => <li key={item.history_id}>
        <Link to={`${historyPath}/${item.history_id}`}>{sourceLabel(item.source)} · {dateLabel(item.recommended_at)}</Link>
        {item.saved && <span>Đã lưu</span>}
        <small>{answerSummary(item.criteria).slice(0, 2).map((answer) => answer.value).join(" · ")}</small>
      </li>)}</ul> : <p>{saved ? "Bạn chưa lưu kết quả tư vấn nào." : "Chưa có lượt tư vấn trên trang này."} <Link to="/paddle-finder">Tư vấn chọn vợt</Link></p>}
      {(page > 1 || data.has_more) && <nav className="history-nav" aria-label="Phân trang lịch sử">
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Trang trước</button>
        <span>Trang {page}</span>
        <button disabled={!data.has_more || page >= 1000} onClick={() => setPage(page + 1)}>Trang sau</button>
      </nav>}
    </>}
    {data && id && <>
      <p>{sourceLabel(data.source)} · {dateLabel(data.recommended_at)}</p>
      <div className="history-actions">
        <button disabled={busy} onClick={() => act("save")}>{data.saved ? "Bỏ lưu kết quả" : "Lưu kết quả"}</button>
        <button disabled={busy} onClick={() => act("rerun")}>Tư vấn lại</button>
        <button disabled={busy} onClick={() => act("delete")}>Xóa khỏi lịch sử</button>
      </div>
      {actionError && <p role="alert">{actionError}</p>}
      <h2>Tiêu chí tư vấn</h2>
      <dl className="history-criteria">{answerSummary(data.criteria).map((item) => <div key={item.key}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>
      <h2>Kết quả tại thời điểm tư vấn</h2>
      {data.snapshot.results.length ? data.snapshot.results.map((item) => <SnapshotProduct key={item.product_id} item={item} current={data.current_products?.find((product) => product.product_id === item.product_id)} />) : <p>{data.snapshot.empty_result?.message || "Không có sản phẩm phù hợp."}</p>}
      {data.snapshot.limitations?.length > 0 && <details><summary>Giới hạn của kết quả</summary><ul>{data.snapshot.limitations.map((item) => <li key={item}>{item}</li>)}</ul></details>}
      {unsavedResult && <section>
        <h2>Kết quả tư vấn lại</h2>
        <p>Kết quả mới chưa được ghi vào lịch sử.</p>
        {unsavedResult.results.length ? unsavedResult.results.map((item) => <PaddleRecommendationCard key={item.product_id} recommendation={item} />) : <p>{unsavedResult.empty_result?.message || "Không có sản phẩm phù hợp."}</p>}
      </section>}
    </>}
  </>;
}

export default function RecommendationHistoryPage() {
  const { id } = useParams();
  const token = useSyncExternalStore(subscribe, readToken);
  return <main className="container recommendation-history">
    <h1>{id ? "Chi tiết lượt tư vấn" : "Lịch sử tư vấn"}</h1>
    {token ? <HistoryContent key={`${token}:${id || "list"}`} id={id} token={token} /> : <p><Link to="/login">Đăng nhập</Link> để xem lịch sử tư vấn của bạn.</p>}
  </main>;
}
