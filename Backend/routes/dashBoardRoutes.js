// Backend/routes/adminRoutes.js
const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");
const { orderedAtVietnam, completedOrders, parseRevenueRange, readRevenueReport, revenueCsv } = require("../services/revenueReport");

router.use(authenticate, requireAdmin);

router.get("/", (req, res) => {
  const sql = `
    SELECT
      (SELECT COUNT(*) FROM products) AS totalProducts,
      (SELECT COUNT(*) FROM orders) AS totalOrders,
      (SELECT COUNT(*) FROM users) AS totalUsers,
      (SELECT IFNULL(SUM(total_amount), 0)
 FROM orders
 WHERE ${completedOrders}) AS totalRevenue
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return res.status(500).json({
        message: "Lỗi lấy dữ liệu dashboard",
      });
    }

    res.json(results[0]);
  });
});

router.get("/recent-orders", (req, res) => {
  const sql = `
    SELECT 
      order_id,
      user_id,
      full_name,
      order_date,
      total_amount,
      status
    FROM orders
    ORDER BY order_date DESC
    LIMIT 5
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return res.status(500).json({
        message: "Lỗi lấy đơn hàng gần đây",
      });
    }

    res.json(results);
  });
});

router.get("/revenue-by-month", (req, res) => {
  const sql = `
    SELECT
      MONTH(${orderedAtVietnam}) AS month,
      YEAR(${orderedAtVietnam}) AS year,
      SUM(total_amount) AS revenue,
      COUNT(order_id) AS totalOrders
    FROM orders
    WHERE ${completedOrders} AND order_date IS NOT NULL
    GROUP BY year, month
    ORDER BY year, month
  `;

  db.query(sql, (err, results) => {
    if (err) {
      return res.status(500).json({
        message: "Lỗi lấy doanh thu theo tháng",
      });
    }

    res.json(results);
  });
});

const revenueReport = (exportCsv) => async (req, res) => {
  const range = parseRevenueRange(req.query);
  if (!range) return res.status(400).json({ message: "Chọn khoảng ngày hợp lệ, tối đa 366 ngày, và nhóm theo ngày hoặc tháng." });
  try {
    const report = await readRevenueReport(db.promise(), range);
    if (!exportCsv) return res.json(report);
    res.set("Content-Disposition", `attachment; filename="doanh-thu-${range.from}-${range.to}.csv"`);
    return res.type("text/csv").send(revenueCsv(report));
  } catch {
    return res.status(500).json({ message: "Không thể tải báo cáo doanh thu." });
  }
};

router.get("/revenue", revenueReport(false));
router.get("/revenue.csv", revenueReport(true));

module.exports = router;
