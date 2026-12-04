import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import OutlineIcon from "../../components/header/OutlineIcon";
import { useStoreAccount } from "../../components/header/useStoreAccount";
import { apiUrl } from "../../config/api";
import "./style.scss";

const numbers = new Intl.NumberFormat("vi-VN");
const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", compactDisplay: "long", maximumFractionDigits: 1 });
const dates = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
const kpis = [
  ["totalProducts", "Sản phẩm", "package", numbers],
  ["totalOrders", "Đơn hàng", "receipt", numbers],
  ["totalUsers", "Người dùng", "account", numbers],
  ["totalRevenue", "Doanh thu", "chart", currency],
];
const statuses = {
  Pending: ["Chờ xử lý", "pending"],
  Confirmed: ["Đã xác nhận", "confirmed"],
  Shipping: ["Đang giao", "shipping"],
  Completed: ["Hoàn thành", "completed"],
  Cancelled: ["Đã hủy", "cancelled"],
};
const monthLabel = ({ month, year }) => `${String(month).padStart(2, "0")}/${year}`;
const loading = { status: "loading" };

function useDashboardData(path) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(loading);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const { data } = await axios.get(apiUrl(`/api/dashboard/${path}`), { signal });
        if (!signal.aborted) setState({ status: "ready", data });
      } catch {
        if (!signal.aborted) setState({ status: "error" });
      }
    });
    return () => controller.abort();
  }, [path, attempt]);
  return { ...state, retry: () => { setState(loading); setAttempt((value) => value + 1); } };
}

function LoadError({ message, retry }) {
  return <div className="dashboard-state">
    <p role="alert">{message}</p>
    <button type="button" className="dashboard-action" onClick={retry}>Thử lại</button>
  </div>;
}

function RevenueChart({ rows }) {
  const [point, setPoint] = useState(null);
  const top = Math.max(4, ...rows.map(({ revenue }) => Number(revenue)));
  const step = Math.ceil(top / 4);
  const limit = step * 4;
  return (
    <div className="dashboard-chart">
      <div className="dashboard-chart__caption">
        <span>Doanh thu (₫)</span>
        {point && <span className="dashboard-chart__tooltip">
          <strong>Tháng {monthLabel(point)}</strong> · {currency.format(point.revenue)} · {numbers.format(point.totalOrders)} đơn hoàn thành
        </span>}
      </div>
      <div className="dashboard-chart__body">
        <div className="dashboard-chart__axis" aria-hidden="true">
          {[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{compact.format(tick * step)}</span>)}
        </div>
        <div className="dashboard-chart__scroll">
          <ul className="dashboard-chart__bars" style={{ "--bar-count": rows.length }}>
            {rows.map((row) => {
              const month = monthLabel(row);
              const label = `Tháng ${month}, ${currency.format(row.revenue)}, ${numbers.format(row.totalOrders)} đơn hoàn thành`;
              return <li key={month}>
                <button type="button" className="dashboard-chart__bar" aria-label={label}
                  onFocus={() => setPoint(row)} onBlur={() => setPoint(null)}
                  onPointerEnter={() => setPoint(row)} onPointerLeave={(event) => {
                    if (document.activeElement !== event.currentTarget) setPoint(null);
                  }} onClick={() => setPoint(row)}>
                  <span style={{ height: `${Number(row.revenue) / limit * 100}%` }} />
                </button>
                <span className="dashboard-chart__month" aria-hidden="true">{month}</span>
              </li>;
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

function RecentOrders({ orders }) {
  return <div className="dashboard-orders" role="region" aria-label="Bảng đơn hàng gần đây" tabIndex={0}>
    <table>
      <thead>
        <tr>{["Mã đơn", "Khách hàng", "Ngày đặt", "Tổng tiền", "Trạng thái"].map((name) => <th scope="col" key={name}>{name}</th>)}</tr>
      </thead>
      <tbody>
        {orders.map((order) => {
          const [label, variant] = statuses[order.status] ?? [order.status, "neutral"];
          return <tr key={order.order_id}>
            <th scope="row">#DH{order.order_id}</th>
            <td>{order.full_name}{!order.user_id && <small>Khách vãng lai</small>}</td>
            <td><time dateTime={order.order_date}>{dates.format(new Date(order.order_date))}</time></td>
            <td>{currency.format(order.total_amount)}</td>
            <td><span className={`dashboard-status dashboard-status--${variant}`}>{label}</span></td>
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}

export default function DashboardPage() {
  const user = useStoreAccount();
  const overview = useDashboardData("");
  const revenue = useDashboardData("revenue-by-month");
  const orders = useDashboardData("recent-orders");
  const name = user?.full_name || user?.name || "Quản trị viên";

  return (
    <div className="admin-dashboard">
      <header className="admin-dashboard__header">
        <div><h2>Tổng quan quản trị</h2><p>Theo dõi tình hình hoạt động của LuzzShop</p></div>
        <p>Xin chào, <strong>{name}</strong></p>
      </header>

      <section aria-label="Chỉ số tổng quan" aria-busy={overview.status === "loading"}>
        {overview.status === "error" ? <div className="dashboard-panel">
          <LoadError message="Không thể tải chỉ số tổng quan." retry={overview.retry} />
        </div> : <dl className="dashboard-kpis">
          {kpis.map(([key, label, icon, formatter]) => (
            <div className="dashboard-kpi" key={key}>
              <dt><span className="dashboard-kpi__icon"><OutlineIcon name={icon} /></span>{label}</dt>
              <dd>{overview.status === "loading" ? <span className="dashboard-skeleton dashboard-skeleton--value" aria-hidden="true" />
                : formatter.format(overview.data[key])}</dd>
            </div>
          ))}
        </dl>}
      </section>

      <section className="dashboard-panel" aria-labelledby="dashboard-revenue" aria-busy={revenue.status === "loading"}>
        <div className="dashboard-panel__head"><h3 id="dashboard-revenue">Doanh thu theo tháng</h3></div>
        {revenue.status === "loading" && <div className="dashboard-skeleton dashboard-skeleton--chart" aria-hidden="true" />}
        {revenue.status === "error" && <LoadError message="Không thể tải doanh thu theo tháng." retry={revenue.retry} />}
        {revenue.status === "ready" && (revenue.data.length
          ? <RevenueChart rows={revenue.data} /> : <p className="dashboard-state">Chưa có dữ liệu doanh thu.</p>)}
      </section>

      <section className="dashboard-panel" aria-labelledby="dashboard-orders" aria-busy={orders.status === "loading"}>
        <div className="dashboard-panel__head">
          <h3 id="dashboard-orders">Đơn hàng gần đây</h3>
          <Link className="dashboard-action" to="/admin/orders" aria-label="Xem tất cả đơn hàng">Xem tất cả <OutlineIcon name="arrow" /></Link>
        </div>
        {orders.status === "loading" && <div className="dashboard-skeleton dashboard-skeleton--orders" aria-hidden="true" />}
        {orders.status === "error" && <LoadError message="Không thể tải đơn hàng gần đây." retry={orders.retry} />}
        {orders.status === "ready" && (orders.data.length
          ? <RecentOrders orders={orders.data} /> : <p className="dashboard-state">Chưa có đơn hàng</p>)}
      </section>
    </div>
  );
}
