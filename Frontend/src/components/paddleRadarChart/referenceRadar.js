export const axes = [
  ["power", "Sức mạnh"],
  ["control", "Kiểm soát"],
  ["spin", "Độ xoáy"],
  ["sweet_spot", "Điểm ngọt"],
  ["hand_speed", "Tốc độ tay"],
];

export const hasReferenceRadar = (radar) => radar?.version === "v2.0" &&
  /^https:\/\/www\.thichpickleball\.com\/vot\/[a-z0-9-]+\/$/.test(radar.source_url) &&
  axes.every(([key]) => Number.isFinite(radar.scores?.[key]) && radar.scores[key] >= 0 && radar.scores[key] <= 10);
