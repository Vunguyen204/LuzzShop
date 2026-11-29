const express = require("express");
const controller = require("../controllers/recommendationAnalyticsController");
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");
const { analyticsPublicRateLimit, analyticsAdminRateLimit, analyticsAdminBodyLimit } = require("../middleware/recommendationAnalyticsLimits");

const publicRouter = express.Router();
publicRouter.post("/events", analyticsPublicRateLimit, controller.event);

const adminRouter = express.Router();
adminRouter.use(authenticate, requireAdmin, analyticsAdminRateLimit, analyticsAdminBodyLimit);
adminRouter.get("/", controller.report);

module.exports = { publicRouter, adminRouter };
