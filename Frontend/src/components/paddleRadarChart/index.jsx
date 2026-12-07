import "./style.scss";

import { axes, hasReferenceRadar } from "./referenceRadar";

const point = (index, value) => {
  const angle = -Math.PI / 2 + Math.PI * 2 * index / axes.length;
  return [160 + Math.cos(angle) * 84 * value / 10, 112 + Math.sin(angle) * 84 * value / 10];
};

export default function PaddleRadarChart({ radar, productName, showEmpty = false }) {
  if (!hasReferenceRadar(radar)) {
    return showEmpty ? <p>Chưa có đủ năm điểm Radar tham khảo.</p> : null;
  }
  return (
    <figure className="paddle-radar">
      <figcaption>
        <strong>Biểu đồ hiệu năng tham khảo</strong>
        <span>{productName} · Thang điểm 0–10</span>
      </figcaption>
      <svg viewBox="0 0 320 225" role="img">
        <title>Radar năm trục, thang điểm 0–10</title>
        {[2, 4, 6, 8, 10].map(level => <polygon key={level} className="paddle-radar__grid" points={axes.map((_, i) => point(i, level).join(",")).join(" ")} />)}
        {axes.map(([key], i) => {
          const [x, y] = point(i, 10);
          return <line key={key} className="paddle-radar__axis" x1="160" y1="112" x2={x} y2={y} />;
        })}
        <polygon className="paddle-radar__value" points={axes.map(([key], i) => point(i, radar.scores[key]).join(",")).join(" ")} />
        {axes.map(([key, label], i) => {
          const [x, y] = point(i, 12.5);
          return <text key={key} x={x} y={y} textAnchor="middle" dominantBaseline="middle">{label}</text>;
        })}
      </svg>
      <dl className="paddle-radar__scores">
        {axes.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{radar.scores[key].toLocaleString("vi-VN")} / 10</dd></div>)}
      </dl>
    </figure>
  );
}
