const express = require("express");

const router = express.Router();

const authController = require(
  "../controllers/authController"
);
const { authenticate } = require("../middleware/authMiddleware");
const { changePassword } = require("../controllers/changePasswordController");
const { forgotPassword, resetPassword } = require("../controllers/passwordResetController");

router.post(
  "/register",
  authController.register
);

router.post(
  "/login",
  authController.login
);

router.patch("/password", authenticate, changePassword);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

module.exports = router;
