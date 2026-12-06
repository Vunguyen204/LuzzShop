const dayMs = 86400000;
const vietnamOffset = 7 * 3600;
const orderedAtVietnam = `DATE_ADD('1970-01-01 00:00:00',
  INTERVAL (UNIX_TIMESTAMP(order_date) + ${vietnamOffset}) SECOND)`;
const completedOrders = "status = 'Completed'";
const periodFormats = { day: "%Y-%m-%d", month: "%Y-%m" };
const knownBreakdown = "subtotal IS NOT NULL AND discount_amount IS NOT NULL AND shipping_fee IS NOT NULL";

function parseDay(value) {
  if (typeof value !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(value)) return NaN;
  const result = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(result) && new Date(result).toISOString().startsWith(value) ? result : NaN;
}

function parseRevenueRange({ from, to, group = "month" }) {
  const start = parseDay(from);
  const end = parseDay(to);
  if (typeof group !== "string" || !Object.hasOwn(periodFormats, group) ||
      !Number.isFinite(start) || !Number.isFinite(end) || end < start || end - start >= 366 * dayMs) return null;
  return { from, to, group, start: start / 1000 - vietnamOffset, end: (end + dayMs) / 1000 - vietnamOffset };
}

const emptySummary = {
  totalOrders: 0, revenue: "0.00", breakdownOrders: 0, subtotal: null, discount: null, shipping: null,
};

async function readRevenueReport(db, range) {
  const [rows] = await db.execute(
    `SELECT DATE_FORMAT(${orderedAtVietnam}, ?) AS period,
            COUNT(*) AS totalOrders, SUM(total_amount) AS revenue,
            COUNT(CASE WHEN ${knownBreakdown} THEN 1 END) AS breakdownOrders,
            SUM(CASE WHEN ${knownBreakdown} THEN subtotal END) AS subtotal,
            SUM(CASE WHEN ${knownBreakdown} THEN discount_amount END) AS discount,
            SUM(CASE WHEN ${knownBreakdown} THEN shipping_fee END) AS shipping
     FROM orders
     WHERE ${completedOrders} AND UNIX_TIMESTAMP(order_date) >= ? AND UNIX_TIMESTAMP(order_date) < ?
     GROUP BY period WITH ROLLUP`,
    [periodFormats[range.group], range.start, range.end],
  );
  const totals = rows.find((row) => row.period === null && row.totalOrders > 0);
  const summary = totals ? Object.fromEntries(Object.entries(totals).filter(([key]) => key !== "period")) : emptySummary;
  return { from: range.from, to: range.to, group: range.group, summary, rows: rows.filter((row) => row.period !== null) };
}

function revenueCsv(report) {
  const fields = ["period", "totalOrders", "revenue", "breakdownOrders", "subtotal", "discount", "shipping"];
  const heading = "Kỳ,Số đơn hoàn thành,Doanh thu (VND),Số đơn có cơ cấu,Tiền hàng có cơ cấu (VND),Giảm giá có cơ cấu (VND),Phí vận chuyển có cơ cấu (VND)";
  // Only generated periods and decimal scalars are exportable. No customer or cell formula text.
  const safeCell = (value) => /^-?\d+(?:\.\d+)?$|^20\d{2}-\d{2}(?:-\d{2})?$/.test(String(value)) ? String(value) : "";
  return "\uFEFF" + [heading, ...report.rows.map((row) => fields.map((field) => safeCell(row[field])).join(","))].join("\r\n") + "\r\n";
}

module.exports = { orderedAtVietnam, completedOrders, parseRevenueRange, readRevenueReport, revenueCsv };
