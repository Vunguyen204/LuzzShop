import { useCallback, useEffect, useState } from "react";
import AdminButton from "../../components/adminButton";
import { getRecommendationAnalytics } from "../../api/recommendationAnalyticsApi";
import { analyticsLabel, dateRangeQuery, distributionPercent, formatAnalyticsPercent } from "../../config/recommendationAnalytics";
import "./style.scss";

const inputDate = (date) => {
  return new Date(date.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
};
const defaultFilters = () => {
  const to = new Date(), from = new Date(to.getTime() - 29 * 86_400_000);
  return { from: inputDate(from), to: inputDate(to), source: "ALL" };
};
const errorMessage = (error) => error.response?.data?.error?.message || (error.code === "ECONNABORTED" ? "Yêu cầu thống kê đã quá thời gian chờ." : "Không thể tải dữ liệu analytics lúc này.");

const Distribution = ({ title, group, items = [] }) => {
  const total = items.reduce((sum, item) => sum + Number(item.count || 0), 0);
  return <article className="analytics-distribution"><h3>{title}</h3>{items.length ? <ul>{items.map((item) => {
    const percent = distributionPercent(item.count, total);
    return <li key={item.value}><div><span>{analyticsLabel(group, item.value)}</span><strong>{item.count} <small>({percent}%)</small></strong></div><i aria-hidden="true"><b style={{ width: `${percent}%` }} /></i></li>;
  })}</ul> : <p>Chưa có dữ liệu trong khoảng thời gian này.</p>}</article>;
};

const trendMetrics = [
  ["started", "Bắt đầu"],
  ["completed", "Có kết quả"],
  ["empty", "Không có kết quả"],
];

const DailyTrend = ({ days, hasRuns }) => {
  if (!days?.length) return <p>Chưa tải được số liệu theo ngày.</p>;
  if (!hasRuns) return <p>Chưa có lượt tư vấn trong khoảng đã chọn.</p>;
  const peak = Math.max(1, ...days.map((day) => day.started));
  return <>
    <ul className="analytics-trend-legend">{trendMetrics.map(([key, label]) =>
      <li key={key} data-metric={key}>{label}</li>
    )}</ul>
    <div className="analytics-trend-scroll" tabIndex={0} role="region" aria-label="Biểu đồ lượt tư vấn theo ngày, có thể cuộn ngang">
      <ol className="analytics-trend-days">{days.map((day) => {
        const label = `${day.date.slice(8)}/${day.date.slice(5, 7)}`;
        const detail = [day.date, ...trendMetrics.map(([key, name]) => `${name}: ${day[key]}`)].join(", ");
        return <li key={day.date} title={detail}>
          <div className="analytics-trend-bars" role="img" aria-label={detail}>
            {trendMetrics.map(([key]) => <i key={key} data-metric={key} style={{ height: `${day[key] / peak * 100}%` }} />)}
          </div>
          <time dateTime={day.date}>{label}</time>
        </li>;
      })}</ol>
    </div>
    <p>Kết quả được tính vào ngày bắt đầu tư vấn. Mốc cao nhất: {peak} lượt.</p>
  </>;
};

const AdminRecommendationAnalyticsPage = () => {
  const [filters, setFilters] = useState(defaultFilters);
  const [applied, setApplied] = useState(defaultFilters);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (current, signal) => {
    setLoading(true); setError("");
    try { setData(await getRecommendationAnalytics(dateRangeQuery(current), { signal })); }
    catch (requestError) { if (requestError.code !== "ERR_CANCELED") setError(errorMessage(requestError)); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { void load(applied, controller.signal); }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [applied, load]);
  const apply = (event) => { event.preventDefault(); if (filters.from && filters.to && filters.from <= filters.to) setApplied({ ...filters }); else setError("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc."); };
  const totals = data?.totals || {}; const rates = data?.rates || {}; const demand = data?.demand_distribution || {};
  const kpis = [
    { label: "Lượt bắt đầu", value: totals.started ?? 0, note: "Mỗi lần chạy hoặc bắt đầu lại là một lượt" },
    { label: "Lượt có kết quả", value: totals.completed ?? 0, note: "Không bao gồm lượt không tìm thấy sản phẩm" },
    { label: "Tỷ lệ hoàn thành", value: formatAnalyticsPercent(rates.completion_rate), note: "Lượt hoàn tất hoặc không có kết quả / lượt bắt đầu" },
    { label: "Tỷ lệ không có kết quả", value: formatAnalyticsPercent(rates.empty_rate), note: "Lượt không có kết quả / lượt đã kết thúc" },
    { label: "Tỷ lệ nhấp đề xuất", value: formatAnalyticsPercent(rates.click_through_rate), note: "Lượt có nhấp / lượt có kết quả; không phải tỷ lệ mua hàng" },
  ];
  const empty = !loading && !error && Number(totals.started || 0) === 0;

  return <section className="admin-analytics">
    <header className="admin-analytics__header"><div><h2>Hiệu quả tư vấn chọn vợt</h2><p>Theo dõi lượt tư vấn ẩn danh từ Paddle Finder và Chatbot. Chỉ số nhấp không đại diện cho đơn hàng hay độ chính xác của gợi ý.</p></div><span><i className="fa-solid fa-shield-halved" /> Không lưu dữ liệu cá nhân</span></header>

    <form className="admin-analytics__filters" onSubmit={apply}>
      <label htmlFor="analytics-from">Từ ngày<input id="analytics-from" name="from" type="date" value={filters.from} max={filters.to} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} /></label>
      <label htmlFor="analytics-to">Đến ngày<input id="analytics-to" name="to" type="date" value={filters.to} min={filters.from} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} /></label>
      <label htmlFor="analytics-source">Nguồn tư vấn<select id="analytics-source" name="source" value={filters.source} onChange={(event) => setFilters((current) => ({ ...current, source: event.target.value }))}><option value="ALL">Tất cả nguồn</option><option value="FINDER">Paddle Finder</option><option value="CHATBOT">Chatbot</option></select></label>
      <AdminButton type="submit" icon="fa-filter" loading={loading}>Áp dụng</AdminButton>
    </form>

    {error && <div className="admin-analytics__error" role="alert"><div><strong>Không tải được thống kê</strong><p>{error}</p></div><AdminButton size="sm" variant="secondary" icon="fa-rotate-right" onClick={() => load(applied)}>Thử lại</AdminButton></div>}
    {loading && !data ? <div className="admin-analytics__loading" role="status"><i className="fa-solid fa-spinner fa-spin" /><span>Đang tổng hợp dữ liệu tư vấn…</span></div> : <>
      <div className="admin-analytics__kpis">{kpis.map((item, index) => <article key={item.label} className={index === 4 ? "is-accent" : ""}><span>{item.label}</span><strong>{item.value}</strong><small>{item.note}</small></article>)}</div>
      {empty && <div className="admin-analytics__empty"><i className="fa-regular fa-chart-bar" /><div><h3>Chưa có lượt tư vấn trong khoảng đã chọn</h3><p>Thay đổi khoảng thời gian hoặc nguồn để kiểm tra dữ liệu khác.</p></div></div>}

      <div className="admin-analytics__grid">
        <section className="admin-analytics__trend"><div><h3>Xu hướng lượt tư vấn</h3><span>Giờ Việt Nam</span></div><DailyTrend days={data?.daily_series} hasRuns={totals.started > 0} /></section>
        <Distribution title="Nguồn tư vấn" group="source" items={data?.source_distribution} />
      </div>

      <section className="admin-analytics__section"><header><h3>Phân bố nhu cầu người chơi</h3><p>Mỗi lượt đã hoàn tất đóng góp một giá trị cho từng tiêu chí.</p></header><div className="admin-analytics__distributions">
        <Distribution title="Trình độ" group="skill_level" items={demand.skill_level} />
        <Distribution title="Lối chơi" group="play_style" items={demand.play_style} />
        <Distribution title="Nền tảng thể thao" group="sport_background" items={demand.sport_background} />
        <Distribution title="Ưu tiên chính" group="primary_priority" items={demand.primary_priority} />
        <Distribution title="Trọng lượng mong muốn" group="weight_preference" items={demand.weight_preference} />
        <Distribution title="Khoảng ngân sách" group="budget_band" items={demand.budget_band} />
      </div></section>

      <section className="admin-analytics__section admin-analytics__products"><header><h3>Sản phẩm được đề xuất và nhấp</h3><p>CTR sản phẩm = lượt nhấp duy nhất / số lần xuất hiện trong kết quả.</p></header>{data?.top_products?.length ? <div className="admin-analytics__table"><table><thead><tr><th>Sản phẩm</th><th>Lần được đề xuất</th><th>Lượt nhấp</th><th>Tỷ lệ nhấp</th></tr></thead><tbody>{data.top_products.map((product) => <tr key={product.product_id}><td><strong>{product.product_name || `Sản phẩm #${product.product_id}`}</strong><small>#{product.product_id}</small></td><td>{product.impressions}</td><td>{product.clicks}</td><td><b>{formatAnalyticsPercent(product.ctr)}</b></td></tr>)}</tbody></table></div> : <p className="admin-analytics__no-products">Chưa có sản phẩm nào được đề xuất trong khoảng đã chọn.</p>}</section>
    </>}
  </section>;
};

export default AdminRecommendationAnalyticsPage;
