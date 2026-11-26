const express = require("express");
const controller = require("../controllers/paddleFinderController");
const { paddleFinderRateLimit } = require("../middleware/paddleFinderRateLimit");
const router = express.Router();
router.post("/recommendations", paddleFinderRateLimit, controller.recommendations);
module.exports = router;
