import { useState } from "react";
const numbers = new Intl.NumberFormat("vi-VN");
const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", compactDisplay: "long", maximumFractionDigits: 1 });
const monthLabel = ({ month, year }) => `Tháng ${String(month).padStart(2, "0")}/${year}`;

export default function RevenueChart({ rows, labelPeriod = monthLabel }) {
  const [point, setPoint] = useState(null);
  const top = Math.max(4, ...rows.map(({ revenue }) => Number(revenue)));
  const step = Math.ceil(top / 4);
  const limit = step * 4;
  return (
    <div className="dashboard-chart">
      <div className="dashboard-chart__caption">
        <span>Doanh thu (₫)</span>
        {point && <span className="dashboard-chart__tooltip">
          <strong>{labelPeriod(point)}</strong> · {currency.format(point.revenue)} · {numbers.format(point.totalOrders)} đơn hoàn thành
        </span>}
      </div>
      <div className="dashboard-chart__body">
        <div className="dashboard-chart__axis" aria-hidden="true">
          {[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{compact.format(tick * step)}</span>)}
        </div>
        <div className="dashboard-chart__scroll">
          <ul className="dashboard-chart__bars" style={{ "--bar-count": rows.length }}>
            {rows.map((row) => {
              const month = labelPeriod(row);
              const label = `${month}, ${currency.format(row.revenue)}, ${numbers.format(row.totalOrders)} đơn hoàn thành`;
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
