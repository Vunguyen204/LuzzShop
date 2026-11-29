import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { historyPath, isHistoryId, setHistorySaved } from "../../api/recommendationHistoryApi";

function HistoryActions({ id }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef(false);
  if (!isHistoryId(id) || !localStorage.getItem("token")) return null;

  const toggle = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(false);
    try { setSaved((await setHistorySaved(id, !saved)).saved); }
    catch { setError(true); }
    finally { pending.current = false; setBusy(false); }
  };
  return <div className="history-actions">
    <button type="button" disabled={busy} aria-pressed={saved} onClick={toggle}>{saved ? "Bỏ lưu kết quả" : "Lưu kết quả"}</button>
    <Link to={`${historyPath}/${id}`}>Xem trong lịch sử</Link>
    {error && <span role="alert">Không thể cập nhật kết quả đã lưu. Hãy thử lại.</span>}
  </div>;
}

export default HistoryActions;
