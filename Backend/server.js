const express = require("express");
const cors = require("cors");
require("dotenv").config();

const db = require("./config/db");
const path = require("path");
const menuRoutes = require("./routes/menuRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const { productReviews, adminProductReviews } = require("./routes/productReviewRoutes");
const productVariantRoutes = require("./routes/productVariantRoutes");
const authRoutes = require("./routes/authRoutes");
const brandRoutes = require("./routes/brandRoutes");
const orderRoutes = require("./routes/orderRoutes");
const userRoutes = require("./routes/userRoutes");
const dashBoardRoutes = require("./routes/dashBoardRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const paddleSpecRoutes = require("./routes/paddleSpecRoutes");
const paddleFinderRoutes = require("./routes/paddleFinderRoutes");
const chatbotRoutes = require("./routes/chatbotRoutes");
const { adminRouter: recommendationAnalyticsAdminRoutes } = require("./routes/recommendationAnalyticsRoutes");

const app = express();

app.use(cors());
app.use(express.json());
app.use(["/api/auth/forgot-password", "/api/auth/reset-password"], (error, _req, res, _next) => {
  const status = error.status === 413 ? 413 : 400;
  res.status(status).json({ message: "Dữ liệu yêu cầu đặt lại mật khẩu không hợp lệ." });
});
app.use("/api", (error, _req, res, next) => {
  const { status } = error;
  if (!Number.isInteger(status) || status < 400 || status >= 500) return next(error);
  const message = status === 413 ? "Dữ liệu yêu cầu vượt quá giới hạn." : "Dữ liệu yêu cầu không hợp lệ.";
  res.status(status).json({ message });
});

app.use("/uploads", express.static("uploads"));
app.use("/api/auth", authRoutes);
app.use("/api/menus", menuRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/products", productReviews);
app.use("/api/admin/product-reviews", adminProductReviews);
app.use("/api/product-variants", productVariantRoutes);
app.use("/api/admin/inventory", require("./routes/inventoryRoutes"));
app.use("/api/brands", brandRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin/shipping-policy", require("./routes/shippingPolicyRoutes"));
app.use("/api/admin/vouchers", require("./routes/voucherRoutes"));
app.use("/api/users", userRoutes);
app.use("/api/me/addresses", require("./routes/addressRoutes"));
app.use("/api/dashboard", dashBoardRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/admin/paddle-specs", paddleSpecRoutes);
app.use("/api/paddle-finder", paddleFinderRoutes);
app.use("/api/chatbot", chatbotRoutes);
app.use("/api/recommendation-history", require("./routes/recommendationHistoryRoutes"));
app.use("/api/admin/recommendation-analytics", recommendationAnalyticsAdminRoutes);
app.use("/api/admin/product-imports", require("./routes/productImportRoutes").createProductImportRouter());

app.use("/api", (error, _req, res, _next) => {
  if (res.headersSent) return res.destroy();
  const isErrorStatus = (value) => Number.isInteger(value) && value >= 400 && value < 600;
  const status = isErrorStatus(error?.status) ? error.status
    : isErrorStatus(error?.statusCode) ? error.statusCode : 500;
  const message = status < 500 ? "Dữ liệu yêu cầu không hợp lệ." : "Không thể xử lý yêu cầu lúc này.";
  return res.status(status).json({ message });
});

app.get("/", (req, res) => {
  res.send("Backend LuzzShop đang chạy");
});

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server đang chạy tại http://localhost:${PORT}`);
  });
}

module.exports = app;
