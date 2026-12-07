export const FINDER_DEFAULT_ANSWERS = Object.freeze({
  skill_level: "",
  play_style: "",
  sport_background: "NONE",
  primary_priority: "",
  weight_preference: "NO_PREFERENCE",
  budget_vnd: "",
});

export const FINDER_QUESTIONS = Object.freeze([
  {
    key: "skill_level",
    title: "Bạn đang ở trình độ nào?",
    hint: "Chọn mức gần nhất với trải nghiệm hiện tại của bạn.",
    options: [
      ["BEGINNER", "Mới bắt đầu", "Đang làm quen kỹ thuật và nhịp độ chơi"],
      ["INTERMEDIATE", "Trung cấp", "Đã chơi ổn định và hiểu lối đánh của mình"],
      ["ADVANCED", "Nâng cao", "Có kỹ thuật, chiến thuật và yêu cầu rõ ràng"],
      ["UNSURE", "Chưa xác định", "Tôi chưa chắc nên tự đánh giá ở mức nào"],
    ],
  },
  {
    key: "play_style",
    title: "Bạn muốn thiên về điều gì?",
    hint: "Đây là sở thích chơi, không phải đánh giá hiệu năng đã đo trong phòng thử nghiệm.",
    options: [
      ["POWER", "Sức mạnh và tầm với", "Ưu tiên hình học hỗ trợ đòn đánh có đòn bẩy"],
      ["CONTROL", "Kiểm soát", "Ưu tiên hình học dễ căn mặt vợt hơn"],
      ["BALANCED", "Cân bằng", "Không thiên hẳn về một hướng"],
      ["UNSURE", "Chưa xác định", "Để hệ thống không áp quy tắc từ câu hỏi này"],
    ],
  },
  {
    key: "sport_background",
    title: "Bạn từng chơi môn nào nhiều nhất?",
    hint: "Nền tảng vận động chỉ là tín hiệu tham khảo cho chiều dài thân và cán.",
    options: [
      ["TENNIS", "Tennis", "Quen tầm với và cán dài hơn"],
      ["BADMINTON", "Cầu lông", "Quen thao tác nhanh, gọn"],
      ["TABLE_TENNIS", "Bóng bàn", "Quen phản xạ và chuyển hướng nhanh"],
      ["NONE", "Chưa có nền tảng", "Không áp quy tắc từ môn trước đây"],
      ["OTHER", "Môn khác", "Không áp quy tắc đặc thù"],
    ],
  },
  {
    key: "primary_priority",
    title: "Trải nghiệm nào quan trọng nhất với bạn?",
    hint: "Lựa chọn này điều chỉnh trọng số giữa bốn nhóm thông số hình học.",
    options: [
      ["FORGIVENESS", "Dễ căn mặt vợt", "Ưu tiên mặt vợt rộng hơn; không phải phép đo sweet spot"],
      ["MANEUVERABILITY", "Linh hoạt", "Ưu tiên trọng lượng và kích thước gọn hơn"],
      ["REACH", "Tầm với", "Ưu tiên thân và cán dài hơn"],
      ["TWO_HANDED", "Đánh hai tay", "Ưu tiên chiều dài cán"],
      ["BALANCED", "Cân bằng", "Phân bổ trọng số đều hơn"],
      ["UNSURE", "Chưa xác định", "Không áp một ưu tiên chính"],
    ],
  },
  {
    key: "weight_preference",
    title: "Bạn thích cảm giác trọng lượng nào?",
    hint: "Đây là nhóm ưu tiên, không phải giới hạn theo gram. Trọng lượng tĩnh không đồng nghĩa với quán tính vung.",
    options: [
      ["LIGHTER", "Nhẹ hơn", "Ưu tiên mức trọng lượng tĩnh nhẹ"],
      ["MEDIUM", "Trung bình", "Ưu tiên mức trọng lượng phổ biến trong dữ liệu hiện có"],
      ["HEAVIER", "Đầm hơn", "Ưu tiên mức trọng lượng tĩnh cao hơn"],
      ["NO_PREFERENCE", "Không ưu tiên", "Không dùng trọng lượng để chấm điểm"],
    ],
  },
  {
    key: "budget_vnd",
    title: "Ngân sách tối đa của bạn?",
    hint: "Hệ thống chỉ xét sản phẩm có giá không vượt mức này và đang còn biến thể mua được.",
    type: "budget",
  },
]);

export const ANSWER_LABELS = Object.freeze(Object.fromEntries(
  FINDER_QUESTIONS.flatMap((question) => (question.options || []).map(([value, label]) => [`${question.key}.${value}`, label])),
));

export const CRITERION_LABELS = Object.freeze({
  weight_fit: "Trọng lượng tĩnh",
  face_fit: "Chiều rộng mặt vợt",
  length_fit: "Chiều dài tổng thể",
  handle_fit: "Chiều dài cán",
});

export const formatVnd = (value) => Number(value || 0).toLocaleString("vi-VN") + " ₫";
export const formatPercent = (value) => `${Math.round(Number(value || 0) * (Number(value) <= 1 ? 100 : 1))}%`;
export const displayValue = (value, suffix = "") => value === null || value === undefined || value === "" ? "Chưa có dữ liệu" : `${value}${suffix}`;

export const validateFinderStep = (step, answers) => {
  const question = FINDER_QUESTIONS[step];
  if (!question) return "";
  const value = answers[question.key];
  if (question.type === "budget") {
    const budget = Number(value);
    if (!Number.isInteger(budget) || budget < 1 || budget > 100_000_000) return "Nhập ngân sách tối đa từ 1 đến 100.000.000 đồng.";
    return "";
  }
  return value ? "" : "Vui lòng chọn một phương án để tiếp tục.";
};

export const buildFinderPayload = (answers, topK = 5) => ({
  answers: {
    skill_level: answers.skill_level,
    play_style: answers.play_style,
    sport_background: answers.sport_background,
    primary_priority: answers.primary_priority,
    weight_preference: answers.weight_preference,
    budget_vnd: Number(answers.budget_vnd),
  },
  top_k: topK,
});

export const nextFinderStep = (step) => Math.min(FINDER_QUESTIONS.length, step + 1);
export const previousFinderStep = (step) => Math.max(0, step - 1);
export const preserveBackendOrder = (results) => Array.isArray(results) ? [...results] : [];

export const answerSummary = (answers) => FINDER_QUESTIONS.map((question) => ({
  key: question.key,
  label: question.title,
  value: question.type === "budget" ? formatVnd(answers[question.key]) : ANSWER_LABELS[`${question.key}.${answers[question.key]}`] || "Chưa chọn",
}));
