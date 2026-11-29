const fallbackId = () => `00000000-0000-4000-8000-${Math.random().toString(16).slice(2).padEnd(12, "0").slice(0, 12)}`;
export const createAnalyticsId = () => globalThis.crypto?.randomUUID?.() || fallbackId();

export const createFinderJourney = () => ({ recommendation_id: createAnalyticsId(), run_id: createAnalyticsId(), completed: false });
export const nextFinderRun = (journey) => ({ recommendation_id: journey.recommendation_id, run_id: createAnalyticsId(), completed: false });
export const startedEvent = (tracking) => ({ event_type: "RECOMMENDATION_STARTED", recommendation_id: tracking.recommendation_id, run_id: tracking.run_id });
export const clickedEvent = ({ run_id }, productId, clickEventId = createAnalyticsId()) => ({ event_type: "RECOMMENDATION_PRODUCT_CLICKED", run_id, click_event_id: clickEventId, product_id: Number(productId) });

export const dateRangeQuery = ({ from, to, source }) => {
  const start = new Date(`${from}T00:00:00+07:00`);
  const end = new Date(Date.parse(`${to}T00:00:00+07:00`) + 86_400_000);
  return { from: start.toISOString(), to: end.toISOString(), ...(source && source !== "ALL" ? { source } : {}) };
};

export const formatAnalyticsPercent = (value) => `${(Number(value || 0) * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
export const distributionPercent = (count, total) => total > 0 ? Math.round(Number(count || 0) / total * 100) : 0;

export const ANALYTICS_LABELS = Object.freeze({
  source: { FINDER: "Paddle Finder", CHATBOT: "Chatbot" },
  skill_level: { BEGINNER: "Mới bắt đầu", INTERMEDIATE: "Trung cấp", ADVANCED: "Nâng cao", UNSURE: "Chưa xác định" },
  play_style: { POWER: "Thiên sức mạnh", CONTROL: "Thiên kiểm soát", BALANCED: "Cân bằng", UNSURE: "Chưa xác định" },
  sport_background: { TENNIS: "Tennis", BADMINTON: "Cầu lông", TABLE_TENNIS: "Bóng bàn", NONE: "Chưa có", OTHER: "Khác" },
  primary_priority: { FORGIVENESS: "Dễ đánh", MANEUVERABILITY: "Linh hoạt", REACH: "Tầm với", TWO_HANDED: "Đánh hai tay", BALANCED: "Cân bằng", UNSURE: "Chưa xác định" },
  weight_preference: { LIGHTER: "Nhẹ", MEDIUM: "Trung bình", HEAVIER: "Nặng", NO_PREFERENCE: "Không ưu tiên" },
  budget_band: { UNDER_2M: "Dưới 2 triệu", "2M_TO_UNDER_4M": "2–dưới 4 triệu", "4M_TO_UNDER_6M": "4–dưới 6 triệu", "6M_AND_ABOVE": "Từ 6 triệu" },
});

export const analyticsLabel = (group, value) => ANALYTICS_LABELS[group]?.[value] || value || "Chưa có dữ liệu";
