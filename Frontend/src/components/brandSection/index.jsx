import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { apiUrl } from "../../config/api";
import "./style.scss";

const bundledLogos = import.meta.glob("../../assets/images/brands/*.{jpg,png,webp}", {
  eager: true, import: "default", query: "?url",
});
const logosBySlug = new Map(Object.entries(bundledLogos).map(([path, url]) => [
  path.split("/").pop().replace(/\.[^.]+$/, ""), url,
]));

function BrandCard({ brand }) {
  const logo = logosBySlug.get(brand.slug.toLowerCase()) ||
    (/^\/uploads\/[a-z0-9_/-]+\.(?:jpe?g|png|webp)$/i.test(brand.logo_url) ? apiUrl(brand.logo_url) : "");
  const [failedLogo, setFailedLogo] = useState(null);
  const hasLogo = logo && failedLogo !== logo;
  const query = new URLSearchParams({ brand: brand.slug });

  return (
    <Link className="brand-section__card" to={`/products?${query}`} aria-label={brand.brand_name}>
      <span className="brand-section__logo" aria-hidden="true">
        {hasLogo
          ? <img src={logo} alt="" loading="lazy" decoding="async" onError={() => setFailedLogo(logo)} />
          : <span>{brand.brand_name}</span>}
      </span>
    </Link>
  );
}

export default function BrandSection() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const current = result?.attempt === attempt ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const { data } = await axios.get(apiUrl("/api/brands"), { signal });
        if (!signal.aborted) setResult({ attempt, brands: data.filter((brand) => brand.slug) });
      } catch {
        if (!signal.aborted) setResult({ attempt, error: true });
      }
    });
    return () => controller.abort();
  }, [attempt]);

  return (
    <section className="brand-section" aria-labelledby="featured-brands-heading">
      <div className="brand-section__inner">
        <h2 id="featured-brands-heading">THƯƠNG HIỆU NỔI BẬT</h2>
        <p>Khám phá sản phẩm từ những thương hiệu hàng đầu.</p>
        {!current && <p role="status">Đang tải thương hiệu…</p>}
        {current?.error && (
          <div className="brand-section__status">
            <p role="alert">Không thể tải thương hiệu.</p>
            <button type="button" onClick={() => setAttempt((count) => count + 1)}>Thử lại</button>
          </div>
        )}
        {current?.brands?.length === 0 && <p role="status">Chưa có thương hiệu để hiển thị.</p>}
        {!!current?.brands?.length && (
          <div className="brand-section__strip">
            {current.brands.map((brand) => <BrandCard key={brand.brand_id} brand={brand} />)}
          </div>
        )}
      </div>
    </section>
  );
}
