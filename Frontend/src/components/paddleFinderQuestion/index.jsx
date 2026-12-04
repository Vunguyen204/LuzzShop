import "./style.scss";

const QUESTION_ICONS = {
  skill_level: "fa-chart-simple",
  play_style: "fa-bolt",
  sport_background: "fa-table-tennis-paddle-ball",
  primary_priority: "fa-crosshairs",
  weight_preference: "fa-feather-pointed",
  budget_vnd: "fa-wallet",
};

function PaddleFinderQuestion({ question, value, onChange, error }) {
  if (question.type === "budget") {
    return (
      <div className="finder-question">
        <div className="finder-question__heading">
          <i className={`fa-solid ${QUESTION_ICONS[question.key]}`} aria-hidden="true" />
          <div><h2 tabIndex={-1} data-finder-step-heading>{question.title}</h2><p id="finder-step-hint">{question.hint}</p></div>
        </div>
        <label className="finder-budget">
          <span>Ngân sách tối đa (VNĐ)</span>
          <div><input inputMode="numeric" type="number" min="1" max="100000000" step="100000" value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? "finder-step-hint finder-step-error" : "finder-step-hint"} /><b aria-hidden="true">₫</b></div>
          <small>Ví dụ: 4.000.000 ₫</small>
        </label>
        {error && <p className="finder-question__error" id="finder-step-error" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <fieldset className="finder-question" aria-describedby="finder-step-hint">
      <legend className="finder-question__heading">
        <i className={`fa-solid ${QUESTION_ICONS[question.key]}`} aria-hidden="true" />
        <span><strong tabIndex={-1} data-finder-step-heading>{question.title}</strong><small id="finder-step-hint">{question.hint}</small></span>
      </legend>
      <div className="finder-options">
        {question.options.map(([optionValue, label, description]) => (
          <label key={optionValue} className={`finder-option ${value === optionValue ? "is-selected" : ""}`}>
            <input type="radio" name={question.key} value={optionValue} checked={value === optionValue} onChange={() => onChange(optionValue)} />
            <span className="finder-option__mark" aria-hidden="true" />
            <span><strong>{label}</strong><small>{description}</small></span>
          </label>
        ))}
      </div>
      {error && <p className="finder-question__error" role="alert">{error}</p>}
    </fieldset>
  );
}

export default PaddleFinderQuestion;
