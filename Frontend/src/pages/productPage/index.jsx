import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import ProductCard from "../../components/productCard";
import Breadcrumb from "../../components/breadcrumb";
import Toast from "../../components/toast";
import ProductFilter from "../../components/productFilter";
import { getCatalog } from "../../api/productApi";
import { apiUrl } from "../../config/api";
import { catalogRequest, updateCatalogLocation, pageLinks, toggleCatalogFilter } from "./catalogLocation.js";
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
        const [categories, brands] = await Promise.all([
          axios.get(apiUrl("/api/categories"), { signal }),
          axios.get(apiUrl("/api/brands"), { signal }),
        ]);
        if (!signal.aborted) setResult({ categories: categories.data, brands: brands.data });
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

function CatalogPagination({ page, totalPages, changePage }) {
  return (
    <nav className="catalog-pagination" aria-label="Phân trang sản phẩm">
      <p>Trang {page} / {totalPages}</p>
      <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>Trang trước</button>
      {pageLinks(page, totalPages).map((entry) =>
        typeof entry === "string" ? <span key={entry} aria-hidden="true">…</span> : (
          <button type="button" key={entry} aria-label={`Trang ${entry}`}
            aria-current={entry === page ? "page" : undefined}
            disabled={entry === page} onClick={() => changePage(entry)}>
            {entry}
          </button>
        ),
      )}
      <button type="button" disabled={page === totalPages} onClick={() => changePage(page + 1)}>Trang sau</button>
    </nav>
  );
}

function ProductPage({ saleOnly = false }) {
  const [toast, setToast] = useState(null);
  const { slug } = useParams();
  const [location, setLocation] = useSearchParams();
  const request = catalogRequest(location, { slug, saleOnly });
  const { current, retry } = useCatalog(request.toString());
  const [options, retryOptions] = useCatalogOptions();
  const categories = options?.categories?.map((item) => ({ ...item, slug: item.slug?.toLowerCase() })) ?? [];
  const brands = options?.brands?.map((item) => ({ ...item, slug: item.slug?.toLowerCase() })) ?? [];
  const categoryScope = slug?.toLowerCase();
  const { data, error } = current ?? {};
  const change = (updates) => {
    // BrowserRouter may commit the new URL before React commits the next render.
    const latest = new URLSearchParams(window.location.search);
    const changes = typeof updates === "function" ? updates(latest) : updates;
    if (!changes) return;
    const next = updateCatalogLocation(latest, changes);
    if (next.toString() !== latest.toString()) setLocation(next);
  };
  const toggle = (key, value) => change((latest) => toggleCatalogFilter(latest, key, value));
  const changePage = (page) => change({ page: page === 1 ? null : String(page) });
  const readList = (key) => [...new Set(request.get(key)?.toLowerCase().split(","))];
  const selectedCategories = readList("category");
  const category = categories.find((item) => item.slug === (categoryScope ?? selectedCategories[0]));
  const keyword = request.get("search");
  const title = saleOnly ? "SẢN PHẨM KHUYẾN MÃI"
    : keyword ? `KẾT QUẢ TÌM KIẾM: "${keyword}"`
      : (slug || selectedCategories.length === 1) && category
        ? category.category_name.toUpperCase() : "TẤT CẢ SẢN PHẨM";
  const outOfRange = data && data.page > Math.max(1, data.total_pages);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2500);
  };

  return (
    <div className="product-page">
      <Breadcrumb />
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
      <div className="product-layout">
        <div>
          {slug && <Link to="/products">Xem tất cả danh mục</Link>}
          {options?.error && (
            <p role="alert">Không tải được bộ lọc. <button type="button" onClick={retryOptions}>Thử lại</button></p>
          )}
          <ProductFilter
            categories={categories.filter((item) => item.slug && (!categoryScope || item.slug === categoryScope))}
            brands={brands.filter((item) => item.slug)}
            fixedCategory={Boolean(slug)}
            selectedCategories={selectedCategories}
            toggleCategories={(value) => toggle("category", value)}
            selectedBrands={readList("brand")}
            toggleBrands={(value) => toggle("brand", value)}
            selectedPrices={readList("price_band")}
            togglePrices={(value) => toggle("price_band", value)}
            selectedDiscounts={readList("discount_band")}
            toggleDiscounts={(value) => toggle("discount_band", value)}
            resetFilters={() => change({ category: null, brand: null, price_band: null, discount_band: null, sort: null })}
            showDiscountFilter={saleOnly}
          />
        </div>

        <main className="product-content" aria-busy={!current}>
          <div className="product-content__top">
            <h2>{title}{data && ` (${data.total_items})`}</h2>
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

          {!current && <p role="status">Đang tải sản phẩm…</p>}
          {error && <p role="alert">Không tải được sản phẩm. <button type="button" onClick={retry}>Thử lại</button></p>}
          {outOfRange && (
            <p role="status">Trang {data.page} không có kết quả (tổng {data.total_pages} trang).{" "}
              <button type="button" onClick={() => changePage(Math.max(1, data.total_pages))}>
                {data.total_pages ? "Về trang cuối" : "Về trang đầu"}
              </button>
            </p>
          )}
          {data && !outOfRange && (
            data.items.length ? (
              <>
                <div className="product-list">
                  {data.items.map((product) => (
                    <ProductCard key={product.product_id} product={product} showToast={showToast} />
                  ))}
                </div>
                <CatalogPagination page={data.page} totalPages={data.total_pages} changePage={changePage} />
              </>
            ) : <p role="status">Không có sản phẩm phù hợp. Hãy thử đổi từ khóa hoặc bộ lọc.</p>
          )}
        </main>
      </div>
    </div>
  );
}

export default ProductPage;
