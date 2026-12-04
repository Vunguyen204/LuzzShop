export const heroSlides = [
  {
    id: "performance",
    label: "LUZZSHOP • PICKLEBALL 2026",
    title: ["BỨT PHÁ GIỚI HẠN.", "LÀM CHỦ CUỘC CHƠI."],
    description: "Trang bị phù hợp. Tự tin thi đấu. Nâng tầm phong cách chơi của bạn.",
    image: "/images/hero-performance.webp",
    ctas: [
      { label: "Khám phá sản phẩm", to: "/products" },
    ],
  },
  {
    id: "equipment",
    label: "KHÁM PHÁ BỘ SƯU TẬP",
    title: ["CHỌN ĐÚNG VỢT.", "NÂNG TẦM LỐI CHƠI."],
    description: "Khám phá các dòng vợt Pickleball phù hợp với trình độ và phong cách thi đấu của bạn.",
    image: "/images/paddle-finder/joola-agassi-blue.webp",
    ctas: [
      { label: "Tư vấn chọn vợt", to: "/paddle-finder" },
      { label: "Khám phá vợt", to: "/products?search=vot", category: "paddle" },
    ],
  },
  {
    id: "offers",
    label: "SALE OFF",
    title: ["TRANG BỊ CHẤT LƯỢNG.", "GIÁ TỐT HƠN."],
    description: "Khám phá những sản phẩm đang có ưu đãi tại LuzzShop.",
    ctas: [{ label: "Xem ưu đãi", to: "/saleoff" }],
  },
];

export const HERO_INTERVAL_MS = 6000;
export const wrapSlide = (index, count) => (index % count + count) % count;
export const canAutoplay = ({ paused, hovered, focused, reducedMotion }) =>
  !paused && !hovered && !focused && !reducedMotion;

export function swipeDirection(start, end) {
  const x = end.clientX - start.clientX;
  const y = end.clientY - start.clientY;
  return Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y) * 1.25 ? (x > 0 ? -1 : 1) : 0;
}
