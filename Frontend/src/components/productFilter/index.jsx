import { useState } from "react";
import OutlineIcon from "../header/OutlineIcon";
import { categoryTree } from "../header/navigation";
import { parsePriceRange } from "../../pages/productPage/catalogLocation";
import { priceBands, discountBands, formatVnd } from "./filterOptions";

const maxPrice = 9_999_999_999.99;
const sliderSteps = 1000;
const priceScale = Math.log1p(maxPrice / 1000);
const sliderPosition = (price) => Math.round(Math.log1p(price / 1000) * sliderSteps / priceScale);
const sliderPrice = (position) => Math.min(maxPrice, Math.round(Math.expm1(position * priceScale / sliderSteps) * 1000));

function FilterGroup({ title, children, initiallyOpen = true }) {
  return (
    <details className="filter-sidebar__group" open={initiallyOpen}>
      <summary>{title}<OutlineIcon name="chevron" /></summary>
      <div className="filter-sidebar__options">{children}</div>
    </details>
  );
}

function FilterOption({ value, label, selected, toggle, disabled = false }) {
  return (
    <label className="filter-sidebar__option">
      <input type="checkbox" checked={selected.includes(value)} disabled={disabled} onChange={() => toggle(value)} />
      {label}
    </label>
  );
}

function PriceRange({ min, max, apply }) {
  const [low, setLow] = useState(min);
  const [high, setHigh] = useState(max);
  const [submitted, setSubmitted] = useState(false);
  const range = parsePriceRange(low, high);
  const lowPosition = range ? sliderPosition(Number(range.min_price ?? 0)) : 0;
  const highPosition = range ? sliderPosition(Number(range.max_price ?? maxPrice)) : sliderSteps;
  const error = submitted && !range;
  return (
    <form className="filter-price" onSubmit={(event) => {
      event.preventDefault();
      setSubmitted(true);
      if (range) apply(range);
    }}>
      <div className="filter-price__range">
        <div className="filter-price__track" style={{ "--range-start": `${lowPosition / 10}%`, "--range-end": `${highPosition / 10}%` }} />
        <input type="range" min="0" max={sliderSteps} value={lowPosition}
          aria-label="Kéo giá tối thiểu" aria-valuetext={low ? formatVnd(low) : "Không giới hạn"}
          onChange={(event) => {
            const position = Number(event.target.value);
            if (position <= highPosition) setLow(position === 0 ? "" : String(Math.min(sliderPrice(position), Number(range?.max_price ?? maxPrice))));
          }} />
        <input type="range" min="0" max={sliderSteps} value={highPosition}
          aria-label="Kéo giá tối đa" aria-valuetext={high ? formatVnd(high) : "Không giới hạn"}
          onChange={(event) => {
            const position = Number(event.target.value);
            if (position >= lowPosition) setHigh(position === sliderSteps ? "" : String(Math.max(sliderPrice(position), Number(range?.min_price ?? 0))));
          }} />
      </div>
      <div className="filter-price__inputs">
        <label>Từ (₫)<input inputMode="decimal" value={low} placeholder="0"
          aria-invalid={error || undefined} aria-describedby={error ? "filter-price-error" : undefined}
          onChange={(event) => setLow(event.target.value)} /></label>
        <label>Đến (₫)<input inputMode="decimal" value={high} placeholder="Không giới hạn"
          aria-invalid={error || undefined} aria-describedby={error ? "filter-price-error" : undefined}
          onChange={(event) => setHigh(event.target.value)} /></label>
      </div>
      {error ? <p id="filter-price-error" role="alert">Nhập giá hợp lệ. Giá tối thiểu phải nhỏ hơn hoặc bằng giá tối đa.</p> :
        <output>{low && range ? formatVnd(low) : "0đ"} – {high && range ? formatVnd(high) : "Không giới hạn"}</output>}
      <div className="filter-price__actions">
        <button type="submit">Áp dụng</button>
        <button type="button" onClick={() => {
          setLow("");
          setHigh("");
          setSubmitted(false);
          apply({ min_price: null, max_price: null });
        }}>Đặt lại</button>
      </div>
    </form>
  );
}

export default function ProductFilter({ categories, brands, selected, toggle, prices, applyPrice, showDiscountFilter }) {
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [openGroups] = useState(() => !window.matchMedia("(max-width: 900px)").matches);
  const visibleBrands = showAllBrands ? brands : brands.filter(({ slug }, index) => index < 5 || selected.brand.includes(slug));
  const option = (key, value, label, disabled = false) => (
    <FilterOption key={value} value={value} label={label} selected={selected[key]}
      toggle={(slug) => toggle(key, slug)} disabled={disabled} />
  );
  const limited = (key, slug) => selected[key].length >= 20 && !selected[key].includes(slug);
  const categoryOption = ({ slug, category_name }) => option("category", slug, category_name, limited("category", slug));

  return (
    <aside className="filter-sidebar" aria-label="Bộ lọc sản phẩm">
      <h2><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
        aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4" /></svg>Bộ lọc</h2>
      <FilterGroup title="Danh mục" initiallyOpen={openGroups}>
        {categoryTree(categories).map((category) => (
          <div key={category.category_id}>
            {categoryOption(category)}
            {category.children?.length > 0 && (
              <div className="filter-sidebar__children">{category.children.map(categoryOption)}</div>
            )}
          </div>
        ))}
      </FilterGroup>
      <FilterGroup title="Khoảng giá" initiallyOpen={openGroups}>
        <PriceRange key={JSON.stringify(prices)} {...prices} apply={applyPrice} />
        <details className="filter-sidebar__presets" open={selected.price_band.length > 0}>
          <summary>Mức giá có sẵn <OutlineIcon name="chevron" /></summary>
          {priceBands.map(([value, label]) => option("price_band", value, label))}
        </details>
      </FilterGroup>
      <FilterGroup title="Thương hiệu" initiallyOpen={openGroups}>
        {visibleBrands.map(({ slug, brand_name }) => option("brand", slug, brand_name, limited("brand", slug)))}
        {(visibleBrands.length < brands.length || (showAllBrands && brands.length > 5)) && (
          <button type="button" className="filter-sidebar__more" aria-expanded={showAllBrands}
            onClick={() => setShowAllBrands((expanded) => !expanded)}>{showAllBrands ? "Thu gọn" : "Xem thêm"}</button>
        )}
      </FilterGroup>
      {showDiscountFilter && (
        <FilterGroup title="Mức giảm giá" initiallyOpen={openGroups}>{discountBands.map(([value, label]) => option("discount_band", value, label))}</FilterGroup>
      )}
    </aside>
  );
}
