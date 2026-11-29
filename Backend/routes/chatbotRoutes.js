const express = require("express");
const controller = require("../controllers/chatbotController");
const { chatbotBodyLimit, chatbotLimits } = require("../middleware/chatbotLimits");
const router = express.Router();

const { optionalAuthenticate } = require("../middleware/authMiddleware");
router.post("/messages", chatbotBodyLimit, chatbotLimits, optionalAuthenticate, controller.messages);
router.post("/sessions/:sessionId/reset", chatbotBodyLimit, chatbotLimits, controller.reset);

module.exports = router;
