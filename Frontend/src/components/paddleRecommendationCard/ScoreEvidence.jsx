import { CRITERION_LABELS, displayValue } from "../../config/paddleFinder";
import { fieldLabel, sourceStatusLabel } from "../../config/paddleSpecs";

const coveragePercent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 2 });

function sourceHref(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export default function ScoreEvidence({ suitability, quality, breakdown, sources, missingSpecs }) {
  const scoring = suitability.scoring_coverage;
  const evidence = quality.technical_evidence_coverage;

  return (
    <div className="finder-evidence">
      <dl className="finder-evidence__coverage">
        <div>
          <dt>Dữ liệu dùng để so sánh</dt>
          <dd>{Number.isFinite(scoring) ? coveragePercent.format(scoring) : "Chưa có dữ liệu"}</dd>
        </div>
        <div>
          <dt>Thông số có nguồn đối chiếu</dt>
          <dd>{Number.isFinite(evidence) ? `${evidence}%` : "Chưa có dữ liệu"}</dd>
        </div>
      </dl>

      {breakdown?.length > 0 && (
        <ul className="finder-evidence__criteria">
          {breakdown.map((item) => {
            const scored = item.evaluable && Number.isFinite(item.score);
            return (
              <li className="finder-evidence__criterion" key={item.criterion}>
                <div>
                  <h3>{CRITERION_LABELS[item.criterion] || item.criterion}</h3>
                  <p>
                    {item.facts?.length ? item.facts.map((fact) =>
                      displayValue(fact.value, fact.unit ? ` ${fact.unit}` : "")).join(", ") : "Chưa có dữ liệu"}
                  </p>
                </div>
                <span className="finder-evidence__weight">Trọng số {displayValue(item.weight)}</span>
                {scored ? (
                  <div className="finder-evidence__score">
                    <span className="finder-evidence__bar" aria-hidden="true"><i style={{ width: `${item.score}%` }} /></span>
                    <strong>{item.score}/100</strong>
                  </div>
                ) : <p className="finder-evidence__unscored">Chưa đánh giá được do thiếu dữ liệu có nguồn xác minh.</p>}
              </li>
            );
          })}
        </ul>
      )}

      {sources?.length > 0 && (
        <section className="finder-evidence__sources">
          <h3>Nguồn minh chứng</h3>
          <ul>
            {sources.map((source) => {
              const href = sourceHref(source.url);
              return (
                <li key={source.source_id}>
                  <i className="fa-regular fa-file-lines" aria-hidden="true" />
                  <div>
                    <strong>{source.title}</strong>
                    {source.verification_status && <p>{sourceStatusLabel(source.verification_status)}</p>}
                    {source.supported_fields?.length > 0 && <p>{source.supported_fields.map(fieldLabel).join(", ")}</p>}
                  </div>
                  {href && (
                    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Mở nguồn ${source.title} trong tab mới`}>
                      Mở nguồn <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {missingSpecs?.length > 0 && (
        <p className="finder-evidence__limitations">
          <i className="fa-solid fa-circle-info" aria-hidden="true" />
          <span>Một số thông số nâng cao chưa có dữ liệu. Hệ thống không quy đổi các giá trị chưa biết thành 0.</span>
        </p>
      )}
    </div>
  );
}
