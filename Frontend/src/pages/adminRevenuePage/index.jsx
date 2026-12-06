import { useEffect, useState } from "react";
import axios from "axios";
import RevenueChart from "../../components/revenueChart";
import { apiUrl } from "../../config/api";
import "../adminDashBoardPage/style.scss";
import "./style.scss";

const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency", currency: "VND", minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const todayInVietnam = () => new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());
const initialRange = () => {
  const to = todayInVietnam();
  return { from: `${to.slice(0, 7)}-01`, to, group: "month" };
};
const periodLabel = ({ period }) => period.split("-").reverse().join("/");
const money = (value) => value == null ? "—" : currency.format(value);

export default function AdminRevenuePage() {
  const [draft, setDraft] = useState(initialRange);
  const [request, setRequest] = useState(draft);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const { data } = await axios.get(apiUrl("/api/dashboard/revenue"), { params: request, signal });
        if (!signal.aborted) setResult(data);
      } catch (failure) {
        if (!signal.aborted) setError(failure.response?.data?.message || "Không thể tải báo cáo doanh thu.");
      }
    });
    return () => controller.abort();
  }, [request]);

  function load(range) {
    setResult(null);
    setError("");
    setExportError("");
    setRequest({ ...range });
  }

  async function exportReport() {
    if (exporting || !result) return;
    setExporting(true);
    setExportError("");
    try {
      const { data } = await axios.get(apiUrl("/api/dashboard/revenue.csv"), { params: request, responseType: "blob" });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `doanh-thu-${request.from}-${request.to}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setExportError("Không thể xuất CSV. Vui lòng thử lại.");
    } finally {
      setExporting(false);
    }
  }

  const summary = result?.summary;
  return <div className="admin-dashboard revenue-report">
    <header className="admin-dashboard__header"><div>
      <h2>Báo cáo doanh thu</h2>
      <p>Chỉ tính đơn đã hoàn thành, theo ngày đặt hàng (giờ Việt Nam).</p>
    </div></header>

    <form className="dashboard-panel revenue-report__filters" aria-label="Bộ lọc doanh thu" onSubmit={(event) => {
      event.preventDefault();
      load(draft);
    }}>
      <label>Từ ngày<input required type="date" value={draft.from} max={draft.to}
        onChange={(event) => setDraft({ ...draft, from: event.target.value })} /></label>
      <label>Đến ngày<input required type="date" value={draft.to} min={draft.from}
        onChange={(event) => setDraft({ ...draft, to: event.target.value })} /></label>
      <label>Nhóm theo<select value={draft.group} onChange={(event) => setDraft({ ...draft, group: event.target.value })}>
        <option value="month">Tháng</option><option value="day">Ngày</option>
      </select></label>
      <button type="submit" className="dashboard-action">Áp dụng</button>
      <button type="button" className="dashboard-action" onClick={exportReport} disabled={!result || exporting}>
        {exporting ? "Đang xuất CSV…" : "Xuất CSV"}
      </button>
    </form>
    {exportError && <p role="alert">{exportError}</p>}
    {!result && !error && <p className="dashboard-state" role="status">Đang tải báo cáo doanh thu…</p>}
    {error && <div className="dashboard-panel"><p role="alert">{error}</p>
      <button className="dashboard-action" type="button" onClick={() => load(request)}>Thử lại</button></div>}
    {summary && <>
      <dl className="dashboard-kpis revenue-report__kpis">
        <div className="dashboard-kpi"><dt>Tổng doanh thu</dt><dd>{money(summary.revenue)}</dd></div>
        <div className="dashboard-kpi"><dt>Đơn hoàn thành</dt><dd>{summary.totalOrders.toLocaleString("vi-VN")}</dd></div>
      </dl>
      <section className="dashboard-panel">
        <h3>Cơ cấu giá trị đơn</h3>
        <p>Có cơ cấu đầy đủ cho {summary.breakdownOrders}/{summary.totalOrders} đơn trong kỳ.</p>
        <dl className="revenue-report__breakdown">
          <div><dt>Tiền hàng</dt><dd>{money(summary.subtotal)}</dd></div>
          <div><dt>Giảm giá</dt><dd>{money(summary.discount)}</dd></div>
          <div><dt>Phí vận chuyển</dt><dd>{money(summary.shipping)}</dd></div>
        </dl>
      </section>
      <section className="dashboard-panel">
        <div className="dashboard-panel__head"><h3>Doanh thu theo {result.group === "day" ? "ngày" : "tháng"}</h3></div>
        {result.rows.length ? <RevenueChart rows={result.rows} labelPeriod={periodLabel} />
          : <p className="dashboard-state">Chưa có đơn hoàn thành trong khoảng ngày đã chọn.</p>}
      </section>
    </>}
  </div>;
}
