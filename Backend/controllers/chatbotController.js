const { chatbotService } = require("../services/chatbotService");
const { validateMessageRequest, ChatbotValidationError } = require("../validators/chatbotValidator");
const { ChatSessionError } = require("../services/chatbotSessionStore");
const { ChatbotServiceError } = require("../services/chatbotService");

const errorResponse = (res, error) => {
  if (error instanceof ChatbotValidationError || error instanceof ChatSessionError || error instanceof ChatbotServiceError) {
    return res.status(error.status || 400).json({ code: error.code || "VALIDATION_ERROR", message: error.message, details: error.details || undefined });
  }
  return res.status(500).json({ code: "INTERNAL_ERROR", message: "Chatbot gặp lỗi, vui lòng thử lại" });
};
const createChatbotController = (service = chatbotService) => ({
  messages: async (req, res) => { try { const input = validateMessageRequest(req.body); return res.json(await service.handle(input, req.get("x-chat-session-owner") || null, req.user)); } catch (error) { return errorResponse(res, error); } },
  reset: async (req, res) => { try { return res.json(service.reset(req.params.sessionId, req.get("x-chat-session-owner") || null)); } catch (error) { return errorResponse(res, error); } },
});
const controller = createChatbotController();

module.exports = { ...controller, createChatbotController };
