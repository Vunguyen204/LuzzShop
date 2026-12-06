const { GroqIntentProvider } = require("./groqIntentProvider");
const { AIProviderError } = require("./aiProviderAdapter");
const { createRateWindow } = require("../middleware/rateWindow");

const daily = createRateWindow({ limit: 20, windowMs: 86_400_000, maxKeys: 1 });
const minute = { limit: 2, windowMs: 60_000 };
let provider;

function configuredGroq() {
  if (process.env.GROQ_ENABLED !== "true") return null;
  if (provider) return provider;

  let questions;
  try { questions = JSON.parse(process.env.GROQ_DEMO_QUESTIONS_JSON || "[]"); }
  catch { return null; }
  if (!Array.isArray(questions) || !questions.length || questions.length > 20 ||
      questions.some((question) => typeof question !== "string" || !question.length || Buffer.byteLength(question) > 500)) {
    return null;
  }

  let adapter;
  try { adapter = new GroqIntentProvider({ apiKey: process.env.GROQ_API_KEY, model: process.env.GROQ_MODEL }); }
  catch { return null; }
  const allowed = new Set(questions);
  provider = {
    type: "GROQ",
    model: adapter.model,
    classifyIntent(input, options) {
      if (!allowed.has(input.question)) {
        throw new AIProviderError("CLARIFICATION_REQUIRED", "Câu hỏi nằm ngoài bộ demo AI", { countsForCircuit: false });
      }
      return adapter.classifyIntent(input, { ...options, admit: () => daily.take("groq", minute) });
    },
  };
  return provider;
}

module.exports = { configuredGroq };
