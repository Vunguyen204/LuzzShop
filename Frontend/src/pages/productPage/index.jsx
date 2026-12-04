import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import Breadcrumb from "../../components/breadcrumb";
import Toast from "../../components/toast";
import CatalogFilterPanel from "./CatalogFilterPanel";
import CatalogResults from "./CatalogResults";
import { priceBands, discountBands, formatVnd } from "../../components/productFilter/filterOptions";
import { useStoreCategories } from "../../config/parentCategories";
import OutlineIcon from "../../components/header/OutlineIcon";
import { getCatalog } from "../../api/productApi";
import { apiUrl } from "../../config/api";
import { catalogRequest, clearCatalogFilters, updateCatalogLocation, toggleCatalogFilter } from "./catalogLocation.js";
import "./style.scss";

function useCatalog(query) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const request = useMemo(() => ({ query, attempt }), [query, attempt]);

  useEffect(() => {
    const controller = new AbortController();
    // Let an immediate cleanup (including Strict Mode replay) cancel before sending.
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      getCatalog(request.query, controller.signal).then(
        (data) => {
          if (!controller.signal.aborted) setResult({ request, data });
        },
        () => {
          if (!controller.signal.aborted) setResult({ request, error: true });
        },
      );
    });
    return () => controller.abort();
  }, [request]);

  const current = result?.request === request ? result : null;
  return { current, retry: () => setAttempt((value) => value + 1) };
}

function useCatalogOptions() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(async () => {
      if (controller.signal.aborted) return;
      try {
        const { signal } = controller;
        const { data } = await axios.get(apiUrl("/api/brands"), { signal });
        if (!signal.aborted) setResult({ brands: data });
      } catch {
        if (!controller.signal.aborted) setResult({ error: true });
      }
    });
    return () => controller.abort();
  }, [attempt]);
  return [result, () => {
    setResult(null);
    setAttempt((value) => value + 1);
  }];
}

function AppliedFilters({ selected, labels, prices, toggle, applyPrice, clear }) {
  const chips = Object.entries(selected).flatMap(([key, values]) => (
    values.map((value) => ({
      key: `${key}-${value}`, label: labels[key].get(value) ?? value, remove: () => toggle(key, value),
    }))
  ));
  if (prices.min || prices.max) {
    const label = prices.min && prices.max ? `${formatVnd(prices.min)} – ${formatVnd(prices.max)}`
      : prices.min ? `Từ ${formatVnd(prices.min)}` : `Đến ${formatVnd(prices.max)}`;
    chips.push({ key: "range", label, remove: () => applyPrice({ min_price: null, max_price: null }) });
  }
  if (!chips.length) return null;
  return (
    <div className="catalog-chips" role="group" aria-label="Bộ lọc đang áp dụng">
      {chips.map(({ key, label, remove }) => (
        <button type="button" className="catalog-chips__chip" key={key} onClick={remove} aria-label={`Bỏ bộ lọc ${label}`}>
          {label}<OutlineIcon name="close" />
        </button>
      ))}
      <button type="button" className="catalog-chips__clear" onClick={clear}>Xóa tất cả bộ lọc</button>
    </div>
  );
}

function ProductPage({ saleOnly = false }) {
  const [toast, setToast] = useState(null);
  const { slug } = useParams();
  const navigate = useNavigate();
  const [location, setLocation] = useSearchParams();
  const request = catalogRequest(location, { slug, saleOnly });
  const query = request.toString();
  const { current, retry } = useCatalog(query);
  const resultsHeading = useRef(null);
  const pageNavigation = useRef(null);
  useLayoutEffect(() => {
    if (pageNavigation.current === null) return;
    const target = pageNavigation.current;
    pageNavigation.current = null;
    if (target !== query) return;
    resultsHeading.current?.focus({ preventScroll: true });
    resultsHeading.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [query]);
  const [options, retryOptions] = useCatalogOptions();
  const categories = useStoreCategories().filter((item) => item.slug).map((item) => ({
    ...item, slug: item.slug.toLowerCase(), category_name: item.category_name.replace(/\bPicklebal\b/gi, "Pickleball"),
  }));
  const brands = options?.brands?.filter((item) => item.slug).map((item) => ({ ...item, slug: item.slug.toLowerCase() })) ?? [];
  const categoryScope = slug?.toLowerCase();
  const { data } = current ?? {};
  const change = (updates) => {
    // BrowserRouter may commit the new URL before React commits the next render.
    const latest = new URLSearchParams(window.location.search);
    const routeCategory = categoryScope && window.location.pathname.startsWith("/category/") ? categoryScope : null;
    const effective = new URLSearchParams(latest);
    if (routeCategory) effective.set("category", routeCategory);
    const changes = typeof updates === "function" ? updates(effective) : updates;
    if (!changes) return;
    if (routeCategory && Object.hasOwn(changes, "category")) {
      const next = updateCatalogLocation(effective, changes);
      navigate({ pathname: "/products", search: next.toString() });
      return;
    }
    const next = updateCatalogLocation(latest, changes);
    if (next.toString() !== latest.toString()) setLocation(next);
  };
  const toggle = (key, value) => change((latest) => toggleCatalogFilter(latest, key, value));
  const changePage = (page) => {
    const updates = { page: page === 1 ? null : String(page) };
    const next = updateCatalogLocation(new URLSearchParams(window.location.search), updates);
    const nextQuery = catalogRequest(next, { slug, saleOnly }).toString();
    if (nextQuery === query) return;
    pageNavigation.current = nextQuery;
    change(updates);
  };
  const readList = (key) => [...new Set(request.get(key)?.toLowerCase().split(",").filter(Boolean))];
  const selected = {
    category: readList("category"), brand: readList("brand"),
    price_band: readList("price_band"), discount_band: readList("discount_band"),
  };
  const prices = { min: request.get("min_price") ?? "", max: request.get("max_price") ?? "" };
  const category = categories.find((item) => selected.category.includes(item.slug) &&
    selected.category.every((selectedSlug) => selectedSlug === item.slug ||
      categories.some((child) => child.slug === selectedSlug && String(child.parent_id) === String(item.category_id))));
  const keyword = request.get("search");
  const title = saleOnly ? "SẢN PHẨM KHUYẾN MÃI"
    : keyword ? `KẾT QUẢ TÌM KIẾM: "${keyword}"`
      : category ? category.category_name.toUpperCase() : "KHÁM PHÁ SẢN PHẨM";
  const categoryLabel = category?.category_name ?? slug;
  const contextLabel = saleOnly ? "Sản phẩm khuyến mãi"
    : keyword ? [categoryLabel, "Tìm kiếm"].filter(Boolean).join(" · ") : categoryLabel;
  const breadcrumbs = contextLabel ? [{ to: "/products", label: "Sản phẩm" }, { label: contextLabel }] : [{ label: "Sản phẩm" }];
  const labels = {
    category: new Map(categories.map(({ slug, category_name }) => [slug, category_name])),
    brand: new Map(brands.map(({ slug, brand_name }) => [slug, brand_name])),
    price_band: new Map(priceBands),
    discount_band: new Map(discountBands),
  };
  const filterCount = Object.values(selected).reduce((total, values) => total + values.length, 0) + Number(Boolean(prices.min || prices.max));
  const clear = () => change(clearCatalogFilters);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2500);
  };

  return (
    <div className="product-page">
      <div className="catalog-heading">
        <Breadcrumb items={breadcrumbs} />
        <div className="catalog-heading__inner">
          <h1>{title}</h1>
          <p>Trang bị phù hợp. Sẵn sàng cho mọi trận đấu.</p>
        </div>
      </div>
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
      <div className="product-layout">
        <CatalogFilterPanel filterProps={{ categories, brands, selected, toggle, prices, applyPrice: change, showDiscountFilter: saleOnly }}
          filterCount={filterCount} clear={clear} optionsError={options?.error} retryOptions={retryOptions} />

        <section className="product-content" aria-label="Kết quả danh mục" aria-busy={!current}>
          <div className="product-content__top">
            <h2 ref={resultsHeading} tabIndex={-1}>{data ? `${data.total_items} sản phẩm` : "Sản phẩm"}</h2>
            <label className="sort-box">
              <span>Sắp xếp:</span>
              <select value={request.get("sort") ?? ""} onChange={(event) => change({ sort: event.target.value })}>
                <option value="">Mặc định</option>
                <option value="relevance">Liên quan nhất</option>
                <option value="price_asc">Giá tăng dần</option>
                <option value="price_desc">Giá giảm dần</option>
                <option value="newest">Mới nhất</option>
              </select>
            </label>
          </div>
          <AppliedFilters selected={selected} labels={labels} prices={prices}
            toggle={toggle} applyPrice={change} clear={clear} />
          <CatalogResults current={current} retry={retry} changePage={changePage} showToast={showToast}
            clear={clear} filterCount={filterCount} />
        </section>
      </div>
    </div>
  );
}

export default ProductPage;
