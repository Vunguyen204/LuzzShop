const express = require("express");
const controller = require("../controllers/paddleFinderController");
const advisorController = require("../controllers/paddleAdvisorController");
const { paddleFinderRateLimit } = require("../middleware/paddleFinderRateLimit");
const { advisorBodyLimit, paddleAdvisorLimits } = require("../middleware/paddleAdvisorLimits");
const router = express.Router();
router.post("/recommendations", paddleFinderRateLimit, controller.recommendations);
router.post("/advisor", advisorBodyLimit, paddleAdvisorLimits, advisorController.advisor);
module.exports = router;
