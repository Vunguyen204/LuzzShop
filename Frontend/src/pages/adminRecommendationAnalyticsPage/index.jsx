import { useEffect, useState } from "react";
import AdminButton from "../../components/adminButton";
import { getRecommendationAnalytics } from "../../api/recommendationAnalyticsApi";
import { analyticsLabel, dateRangeQuery, distributionPercent, formatAnalyticsPercent } from "../../config/recommendationAnalytics";
import { productPage, quickFilters, trendAxis, validateFilters } from "./viewModel";
import "./style.scss";

const number = new Intl.NumberFormat("vi-VN");
const presets = [7, 30, 90];
const trendMetrics = [
  ["started", "Bắt đầu"],
  ["completed", "Có kết quả"],
  ["empty", "Không có kết quả"],
];
const groups = [
  ["skill_level", "Trình độ", "fa-layer-group"],
  ["play_style", "Lối chơi", "fa-table-tennis-paddle-ball"],
  ["sport_background", "Nền tảng thể thao", "fa-person-running"],
  ["primary_priority", "Ưu tiên chính", "fa-bullseye"],
  ["weight_preference", "Trọng lượng mong muốn", "fa-scale-balanced"],
  ["budget_band", "Khoảng ngân sách", "fa-wallet"],
];
const dayLabel = (date) => `${date.slice(8)}/${date.slice(5, 7)}`;
const sumCounts = (items) => items.reduce((sum, item) => sum + Number(item.count), 0);

function Distribution({ title, group, icon, items = [] }) {
  const total = sumCounts(items);
  return <article className="analytics-distribution">
    <h4><i className={`fa-solid ${icon}`} aria-hidden="true" />{title}</h4>
    <p>{number.format(total)} lượt trong nhóm</p>
    {group === "budget_band" && <p>Chỉ tính các lượt có ngân sách hợp lệ.</p>}
    {total > 0 ? <ul>{items.map((item) => {
      const percent = distributionPercent(item.count, total);
      return <li key={item.value}>
        <div><span>{analyticsLabel(group, item.value)}</span><strong>{number.format(item.count)} <small>({percent}%)</small></strong></div>
        <i aria-hidden="true"><b style={{ width: `${percent}%` }} /></i>
      </li>;
    })}</ul> : <p>Chưa có dữ liệu cho tiêu chí này.</p>}
  </article>;
}

function SourceChart({ items = [] }) {
  const total = sumCounts(items);
  const sources = ["FINDER", "CHATBOT"].map((value) => ({ value, count: items.find((row) => row.value === value)?.count ?? 0 }));
  const split = total ? sources[0].count / total * 100 : 0;
  return <section className="analytics-panel analytics-source">
    <h3>Nguồn tư vấn</h3>
    <div className="analytics-doughnut" style={{ "--split": `${split}%` }} data-empty={!total}>
      <div><strong>{number.format(total)}</strong><span>Tổng lượt</span></div>
    </div>
    {total === 0 && <p>Chưa có lượt tư vấn theo nguồn.</p>}
    <ul>{sources.map(({ value, count }) => <li key={value} data-source={value}>
      <span>{analyticsLabel("source", value)}</span><strong>{number.format(count)} lượt · {formatAnalyticsPercent(total ? count / total : 0)}</strong>
    </li>)}</ul>
  </section>;
}

function DailyTrend({ days, hasRuns }) {
  const [active, setActive] = useState(null);
  if (!days?.length) return <p>Chưa có chuỗi dữ liệu theo ngày.</p>;
  const { top, ticks } = trendAxis(days);
  const day = days[active];
  const labelCount = Math.min(9, days.length);
  const labelDays = Array.from({ length: labelCount }, (_, index) =>
    days[Math.round(index * (days.length - 1) / Math.max(1, labelCount - 1))]);
  function move(event) {
    const keys = { ArrowLeft: Math.max(0, (active ?? 0) - 1), ArrowRight: Math.min(days.length - 1, (active ?? -1) + 1), Home: 0, End: days.length - 1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    setActive(keys[event.key]);
  }
  return <>
    <ul className="analytics-legend">{trendMetrics.map(([key, label]) => <li key={key} data-metric={key}>{label}</li>)}</ul>
    <div className="analytics-chart">
      <div className="analytics-axis" aria-hidden="true">{ticks.map((tick) => <span key={tick}>{number.format(tick)}</span>)}</div>
      <div className="analytics-plot" style={{ "--days": days.length, "--grid-step": `${100 / (ticks.length - 1)}%` }} tabIndex={0}
        role="group" aria-label="Lượt tư vấn theo ngày. Dùng phím mũi tên để xem số liệu từng ngày." onKeyDown={move} onFocus={() => setActive((current) => current ?? 0)}>
        {days.map((entry, index) => <button key={entry.date} type="button" tabIndex={-1} aria-pressed={active === index}
          onPointerEnter={(event) => { if (event.pointerType === "mouse") setActive(index); }} onClick={() => setActive(index)}
          aria-label={`${dayLabel(entry.date)}, ${trendMetrics.map(([key, label]) => `${label} ${entry[key]}`).join(", ")}`}>
          {trendMetrics.map(([key]) => <i key={key} data-metric={key} style={{ height: `${entry[key] / top * 100}%` }} />)}
        </button>)}
      </div>
      <div className="analytics-dates" aria-hidden="true">{labelDays.map(({ date }, index) =>
        <time className={index % 2 && index !== labelCount - 1 ? "analytics-date-optional" : undefined} key={date} dateTime={date}>{dayLabel(date)}</time>)}
      </div>
    </div>
    <label className="analytics-day-picker">Xem số liệu theo ngày<select value={active ?? ""} onChange={(event) => setActive(Number(event.target.value))}>
      <option value="" disabled>Chọn ngày</option>
      {days.map(({ date }, index) => <option key={date} value={index}>{dayLabel(date)}/{date.slice(0, 4)}</option>)}
    </select></label>
    <p className="analytics-tooltip" role="status">{day
      ? <><strong>{dayLabel(day.date)}</strong>{trendMetrics.map(([key, label]) => <span key={key}>{label} · {number.format(day[key])}</span>)}</>
      : "Chọn một ngày trên biểu đồ để xem số liệu."}</p>
    <p>Kết quả được tính vào ngày bắt đầu tư vấn. {!hasRuns && "Chưa có lượt tư vấn trong khoảng đã chọn."}</p>
  </>;
}

function Products({ products }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("default");
  const [page, setPage] = useState(1);
  const { items, total, pages, current } = productPage(products, search, sort, page);
  return <section className="analytics-panel analytics-products">
    <h3>Sản phẩm được đề xuất và nhấp</h3>
    <p>Bảng gồm các sản phẩm API trả về trong kỳ đã chọn. CTR là lượt nhấp / số lần xuất hiện trong kết quả.</p>
    {products.length > 0 && <div className="analytics-product-filters">
      <label>Tìm sản phẩm<input type="search" placeholder="Nhập tên sản phẩm" value={search}
        onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
      <label>Sắp xếp<select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
        <option value="default">Mặc định</option><option value="impressions">Lượt đề xuất</option>
        <option value="clicks">Lượt nhấp</option><option value="ctr">CTR</option>
      </select></label>
    </div>}
    {items.length > 0 ? <>
      <div className="analytics-table" tabIndex={0} role="region" aria-label="Bảng sản phẩm được đề xuất có thể cuộn">
        <table><thead><tr><th scope="col">Sản phẩm</th><th scope="col">Lần được đề xuất</th><th scope="col">Lượt nhấp</th><th scope="col">CTR</th></tr></thead>
          <tbody>{items.map((product) => <tr key={product.product_id}>
            <td><strong>{product.product_name || `Sản phẩm #${product.product_id}`}</strong><small>#{product.product_id}</small></td>
            <td>{number.format(product.impressions)}</td><td>{number.format(product.clicks)}</td><td>{formatAnalyticsPercent(product.ctr)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="analytics-pagination"><span role="status">Hiển thị {(current - 1) * 10 + 1}–{Math.min(current * 10, total)} trong {total} sản phẩm</span>
        {pages > 1 && <nav aria-label="Phân trang sản phẩm">
          <AdminButton size="sm" icon="fa-chevron-left" iconOnly aria-label="Trang trước" disabled={current === 1} onClick={() => setPage(current - 1)} />
          <span>Trang {current}/{pages}</span>
          <AdminButton size="sm" icon="fa-chevron-right" iconOnly aria-label="Trang sau" disabled={current === pages} onClick={() => setPage(current + 1)} />
        </nav>}
      </div>
    </> : <p role="status">{products.length ? "Không tìm thấy sản phẩm phù hợp." : "Chưa có sản phẩm nào được đề xuất trong khoảng đã chọn."}</p>}
  </section>;
}

const AdminRecommendationAnalyticsPage = () => {
  const [filters, setFilters] = useState(() => quickFilters(30));
  const [query, setQuery] = useState(() => dateRangeQuery(filters));
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [validation, setValidation] = useState("");
  const response = result?.query === query && result.attempt === attempt ? result : null;
  const loading = !response;
  const data = response?.data;

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const data = await getRecommendationAnalytics(query, { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ query, attempt, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ query, attempt, error: error.response?.data?.error?.message || "Không thể tải dữ liệu thống kê lúc này." });
      }
    }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, attempt]);

  function apply(next) {
    const message = validateFilters(next);
    setValidation(message);
    if (message) return;
    const params = dateRangeQuery(next);
    setQuery((previous) => previous.from === params.from && previous.to === params.to && previous.source === params.source ? previous : params);
  }

  function choose(days, source = filters.source) {
    const next = { ...quickFilters(days), source };
    setFilters(next);
    apply(next);
  }

  function update(event) {
    const { name, value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
    setValidation("");
  }

  const totals = data?.totals || {};
  const rates = data?.rates || {};
  const kpis = [
    ["Lượt bắt đầu", number.format(totals.started), "Mỗi lần chạy hoặc bắt đầu lại là một lượt", "fa-play"],
    ["Lượt có kết quả", number.format(totals.completed), "Không bao gồm lượt không tìm thấy sản phẩm", "fa-list-check"],
    ["Tỷ lệ hoàn thành", formatAnalyticsPercent(rates.completion_rate), "Lượt hoàn tất hoặc không có kết quả / lượt bắt đầu", "fa-circle-check"],
    ["Tỷ lệ không có kết quả", formatAnalyticsPercent(rates.empty_rate), "Lượt không có kết quả / lượt đã kết thúc", "fa-magnifying-glass"],
    ["Tỷ lệ nhấp đề xuất", formatAnalyticsPercent(rates.click_through_rate), "Lượt có nhấp / lượt có kết quả, không phải tỷ lệ mua hàng", "fa-arrow-pointer"],
  ];

  return <section className="admin-analytics">
    <header className="analytics-header"><div><h2>Hiệu quả tư vấn chọn vợt</h2><p>Theo dõi lượt tư vấn từ Paddle Finder và Chatbot.</p></div>
      <span><i className="fa-solid fa-shield-halved" aria-hidden="true" /> Không lưu dữ liệu cá nhân</span></header>
    <form className="analytics-panel analytics-filters" noValidate onSubmit={(event) => { event.preventDefault(); apply(filters); }}>
      <div className="analytics-presets" role="group" aria-label="Khoảng ngày nhanh">{presets.map((days) => {
        const range = quickFilters(days);
        return <AdminButton key={days} size="sm" onClick={() => choose(days)} aria-pressed={range.from === filters.from && range.to === filters.to}>{days} ngày</AdminButton>;
      })}</div>
      <div className="analytics-filter-fields">
        <label>Từ ngày<input name="from" type="date" required value={filters.from} onChange={update} /></label>
        <label>Đến ngày<input name="to" type="date" required value={filters.to} onChange={update} /></label>
        <label>Nguồn tư vấn<select name="source" value={filters.source} onChange={update}>
          <option value="ALL">Tất cả nguồn</option><option value="FINDER">Paddle Finder</option><option value="CHATBOT">Chatbot</option>
        </select></label>
        <div className="analytics-actions"><AdminButton type="submit" size="sm" variant="primary" icon="fa-filter">Áp dụng</AdminButton>
          <AdminButton size="sm" onClick={() => choose(30, "ALL")}>Đặt lại</AdminButton></div>
      </div>
      {validation && <p className="analytics-error" role="alert">{validation}</p>}
    </form>
    {loading && <div className="analytics-panel analytics-state" role="status">Đang tổng hợp dữ liệu tư vấn…</div>}
    {response?.error && <div className="analytics-panel analytics-error" role="alert"><strong>Không tải được thống kê</strong><p>{response.error}</p>
      <AdminButton size="sm" icon="fa-rotate-right" onClick={() => setAttempt((value) => value + 1)}>Thử lại</AdminButton></div>}
    {data && <>
      <div className="analytics-kpis">{kpis.map(([label, value, note, icon]) => <article className="analytics-panel" key={label}>
        <i className={`fa-solid ${icon}`} aria-hidden="true" /><span>{label}</span><strong>{value}</strong><small>{note}</small>
      </article>)}</div>
      <div className="analytics-overview">
        <section className="analytics-panel"><h3>Xu hướng lượt tư vấn</h3><p>Giờ Việt Nam</p><DailyTrend days={data?.daily_series} hasRuns={totals.started > 0} /></section>
        <SourceChart items={data.source_distribution} />
      </div>
      <section className="analytics-panel">
        <h3>Phân bố nhu cầu người chơi</h3><p>Tỷ lệ tính trên số lượt được API ghi nhận cho từng tiêu chí. Năm tiêu chí đầu chỉ gồm lượt có câu trả lời.</p>
        <div className="analytics-distributions">{groups.map(([group, title, icon]) =>
          <Distribution key={group} group={group} title={title} icon={icon} items={data.demand_distribution?.[group]} />)}</div>
      </section>
      <Products products={data.top_products || []} />
    </>}
  </section>;
};

export default AdminRecommendationAnalyticsPage;
