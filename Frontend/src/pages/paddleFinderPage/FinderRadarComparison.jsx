import { useEffect, useState } from "react";
import { apiUrl } from "../../config/api";
import PaddleRadarChart from "../../components/paddleRadarChart";
import { hasReferenceRadar } from "../../components/paddleRadarChart/referenceRadar";
import { technicalRows } from "../productDetailPage/technicalRows";

export default function FinderRadarComparison({ results }) {
  const [open, setOpen] = useState(false);
  const [pair, setPair] = useState(() => results.slice(0, 2).map(item => item.slug));
  const [details, setDetails] = useState(null);
  const [failed, setFailed] = useState(false);
  const [first, second] = pair;
  useEffect(() => {
    if (!open || first === second) return;
    const controller = new AbortController();
    Promise.all([first, second].map(async slug => {
      const response = await fetch(apiUrl(`/api/products/slug/${encodeURIComponent(slug)}`), { signal: controller.signal });
      if (!response.ok) throw new Error("Product unavailable");
      return response.json();
    })).then(products => {
      if (!controller.signal.aborted) setDetails(products);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [open, first, second]);

  const bothRated = details?.every(product => hasReferenceRadar(product.reference_radar));
  const incompatible = bothRated && details[0].reference_radar.assessment_version !== details[1].reference_radar.assessment_version;
  return (
    <details className="finder-results__limitations finder-radar-comparison" onToggle={event => {
      if (!event.currentTarget.open) { setDetails(null); setFailed(false); }
      setOpen(event.currentTarget.open);
    }}>
      <summary>So sánh vợt trong kết quả tư vấn</summary>
      {pair.map((slug, index) => <label key={index}>
        Lựa chọn {index + 1} <select value={slug} onChange={event => {
          setDetails(null);
          setFailed(false);
          setPair(current => current.map((value, position) => position === index ? event.target.value : value));
        }}>
          {results.map(item => <option key={item.product_id} value={item.slug}>{item.product_name}</option>)}
        </select>
      </label>)}
      {open && first === second && <p>Hãy chọn hai sản phẩm khác nhau.</p>}
      {open && first !== second && !details && <p role="status">{failed ? "Không thể tải dữ liệu so sánh. Hãy chọn lại sản phẩm." : "Đang tải dữ liệu so sánh…"}</p>}
      {incompatible && <p>Hai bộ điểm khác phiên bản đánh giá. Bạn vẫn có thể đối chiếu thông số.</p>}
      {details?.map(product => <article key={product.product_id}>
        <h3>{product.product_name}</h3>
        <ul>{technicalRows(product.technical_specs ?? {}).map(([label, value]) => <li key={label}>{label}: {value}</li>)}</ul>
        {!incompatible && <PaddleRadarChart radar={product.reference_radar} productName={product.product_name} showEmpty />}
      </article>)}
    </details>
  );
}
