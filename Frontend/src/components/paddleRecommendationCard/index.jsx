import ProductImage from "../productImage";
import { Link } from "react-router-dom";
import { CRITERION_LABELS, displayValue, formatPercent, formatVnd } from "../../config/paddleFinder";
import OutlineIcon from "../header/OutlineIcon";
import ScoreEvidence from "./ScoreEvidence";
import "./style.scss";

const scoreLabel = (label) => ({ PHU_HOP_CAO: "Phù hợp cao", KHA_PHU_HOP: "Khá phù hợp", PHU_HOP_CO_DIEU_KIEN: "Phù hợp có điều kiện", CAN_NHAC_HAN_CHE: "Cần cân nhắc" }[label] || "Mức phù hợp tham khảo");
const customerText = (text = "") => text
  .replace(/band LONG/g, "nhóm thân hoặc cán dài")
  .replace(/band STANDARD/g, "nhóm kích thước tiêu chuẩn")
  .replace(/band COMPACT/g, "nhóm kích thước gọn")
  .replace(/band SHORT/g, "nhóm cán ngắn")
  .replace(/band MEDIUM/g, "nhóm trọng lượng trung bình")
  .replace(/power thực đo/g, "sức mạnh được đo trực tiếp");

function PaddleRecommendationCard({ recommendation, equivalentScore = false, onProductClick, resultsLayout = false }) {
  const { suitability = {}, quality = {} } = recommendation;
  const hasScore = Number.isFinite(suitability.score);
  return (
    <article className={`finder-result-card${resultsLayout ? " finder-result-card--results" : ""}`}>
      <div className="finder-result-card__rank"><span>Gợi ý</span><strong>{recommendation.rank}</strong></div>
      <div className="finder-result-card__image"><ProductImage src={recommendation.image_url} alt={recommendation.product_name} /></div>
      <div className="finder-result-card__main">
        <div className="finder-result-card__identity">
          {(!resultsLayout || quality.technical_evidence_coverage === 100) && (
            <p><i className="fa-solid fa-circle-check" aria-hidden="true" /> Thông số đã xác minh</p>
          )}
          <h2>{recommendation.product_name}</h2>
          <div className="finder-result-card__brand">{recommendation.brand_name || "Thương hiệu đang cập nhật"}</div>
          <div className="finder-result-card__meta">
            <strong>{!resultsLayout || Number.isFinite(recommendation.price) ? formatVnd(recommendation.price) : "Chưa có giá"}</strong>
            {(!resultsLayout || Number.isFinite(recommendation.total_stock)) && (
              <span><i className="fa-solid fa-box" aria-hidden="true" /> {resultsLayout && recommendation.total_stock === 0 ? "Hết hàng" : `Còn ${recommendation.total_stock} sản phẩm`}</span>
            )}
          </div>
        </div>
        <div className="finder-score" aria-label={resultsLayout && !hasScore ? "Chưa có điểm phù hợp" : `Điểm phù hợp ${suitability.score} trên 100`}>
          <strong>{displayValue(suitability.score)}</strong>{(!resultsLayout || hasScore) && <span>/100</span>}
          <small>{scoreLabel(suitability.label)}</small>
        </div>
        {equivalentScore && <p className="finder-result-card__tie">Có mức phù hợp tương đương sản phẩm liền kề theo dữ liệu hiện có.</p>}
        {recommendation.reasons?.length > 0 && <section className="finder-result-card__reasons"><h3>Vì sao được đề xuất</h3><ul>{recommendation.reasons.map((reason) => <li key={reason}>{customerText(reason)}</li>)}</ul></section>}
        {recommendation.tradeoffs?.length > 0 && <section className="finder-result-card__tradeoffs"><h3>Điểm cần cân nhắc</h3><ul>{recommendation.tradeoffs.map((item) => <li key={item}>{customerText(item)}</li>)}</ul></section>}
        <details className="finder-analysis">
          <summary>Xem thông số và phân tích chi tiết {resultsLayout ? <OutlineIcon name="chevron" /> : <i className="fa-solid fa-chevron-down" />}</summary>
          {resultsLayout ? (
            <ScoreEvidence suitability={suitability} quality={quality} breakdown={recommendation.breakdown}
              sources={recommendation.sources} missingSpecs={recommendation.missing_specs} />
          ) : <div className="finder-analysis__content">
            <div className="finder-result-card__signals">
              <span><b>{formatPercent(suitability.scoring_coverage)}</b> dữ liệu dùng để so sánh</span>
              <span><b>{displayValue(quality.technical_evidence_coverage, "%")}</b> thông số có nguồn đối chiếu</span>
            </div>
            <div className="finder-breakdown">
              {(recommendation.breakdown || []).map((item) => (
                <div className="finder-breakdown__row" key={item.criterion}>
                  <div><strong>{CRITERION_LABELS[item.criterion] || item.criterion}</strong><span>Trọng số {item.weight}</span></div>
                  {item.evaluable ? <><div className="finder-breakdown__bar"><i style={{ "--finder-value": `${item.score}%` }} /></div><b>{item.score}/100</b><small>{item.facts?.map((fact) => `${displayValue(fact.value)} ${fact.unit || ""}`.trim()).join(", ")}</small></> : <p>Chưa đánh giá được do thiếu dữ liệu có nguồn xác minh.</p>}
                </div>
              ))}
            </div>
            {recommendation.sources?.length > 0 && <div className="finder-sources"><h3>Nguồn bằng chứng</h3>{recommendation.sources.map((source) => <a key={source.source_id} href={source.url} target="_blank" rel="noreferrer">{source.title}<span>Mở nguồn</span></a>)}</div>}
            {recommendation.missing_specs?.length > 0 && <p className="finder-analysis__missing">Một số thông số nâng cao chưa có dữ liệu. Hệ thống không quy đổi các giá trị chưa biết thành 0.</p>}
          </div>}
        </details>
        <div className="finder-result-card__actions"><Link to={`/products/${recommendation.slug}`} onClick={() => onProductClick?.(recommendation.product_id)}>Xem sản phẩm {resultsLayout ? <OutlineIcon name="arrow" /> : <i className="fa-solid fa-arrow-right" />}</Link></div>
      </div>
    </article>
  );
}

export default PaddleRecommendationCard;
