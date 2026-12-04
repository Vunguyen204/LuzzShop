import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getBestSellers, getCatalog } from "../../api/productApi";
import { useStoreCategories } from "../../config/parentCategories";
import { categoryDestination, categoryTree } from "../header/navigation";
import ProductCard from "../productCard";
import Toast from "../toast";
import "./style.scss";

const saleQuery = new URLSearchParams({ sale_only: "true", sort: "stock_first", limit: "8" });
const getSales = (_, signal) => getCatalog(saleQuery, signal);

function useSectionProducts(load, category) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const current = result?.attempt === attempt && result?.category === category ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    // Skip the replayed effect in development Strict Mode.
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const data = await load(category, signal);
        if (!signal.aborted) setResult({ attempt, category, data });
      } catch {
        if (!signal.aborted) setResult({ attempt, category, failed: true });
      }
    });
    return () => controller.abort();
  }, [attempt, category, load]);

  return { current, retry: () => setAttempt(attempt + 1) };
}

function ProductShelf({ title, description, to, action, children, current, retry, showToast }) {
  return (
    <section className="product-section" aria-label={title}>
      <div className="product-section__inner">
        <div className="product-section__heading">
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <Link to={to}>{action}</Link>
        </div>
        {children}
        {!current && <p className="product-section__status" role="status">Đang tải sản phẩm…</p>}
        {current?.failed && (
          <div className="product-section__status">
            <p role="alert">Không thể tải sản phẩm.</p>
            <button type="button" onClick={retry}>Thử lại</button>
          </div>
        )}
        {current?.data?.items.length === 0 && (
          <p className="product-section__status" role="status">Chưa có sản phẩm trong danh mục này.</p>
        )}
        {current?.data?.items.length > 0 && (
          <div className="product-section__grid">
            {current.data.items.map((product) => (
              <ProductCard key={product.product_id} product={product} showToast={showToast} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function BestSellers({ showToast }) {
  const categories = categoryTree(useStoreCategories()).filter((category) => category.slug);
  const [slug, setSlug] = useState("");
  const category = categories.find((item) => item.slug === slug);
  const { current, retry } = useSectionProducts(getBestSellers, category?.slug);
  const fallback = current?.data?.mode === "featured";

  return (
    <ProductShelf
      title={fallback ? "SẢN PHẨM NỔI BẬT" : "SẢN PHẨM BÁN CHẠY"}
      description={fallback ? "Khám phá những sản phẩm mới còn hàng." : "Những lựa chọn được khách hàng yêu thích."}
      to={category ? categoryDestination(category) : "/products"}
      action="Xem tất cả"
      current={current}
      retry={retry}
      showToast={showToast}
    >
      <div className="product-section__filters" role="group" aria-label="Lọc theo danh mục">
        <button type="button" aria-pressed={!category} onClick={() => setSlug("")}>Tất cả</button>
        {categories.map((item) => (
          <button key={item.slug} type="button" aria-pressed={item === category} onClick={() => setSlug(item.slug)}>
            {item.category_name.replace(/\s+Picklebal{1,2}$/i, "")}
          </button>
        ))}
      </div>
    </ProductShelf>
  );
}

function SaleProducts({ showToast }) {
  const { current, retry } = useSectionProducts(getSales);
  if (current?.data?.items.length === 0) return null;
  return (
    <ProductShelf title="ƯU ĐÃI NỔI BẬT" description="Trang bị chất lượng, giá tốt hơn."
      action="Xem ưu đãi" to="/saleoff" current={current} retry={retry} showToast={showToast} />
  );
}

export default function ProductSection() {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(timeout);
  }, [toast]);

  const showToast = (message, type = "success") => setToast({ message, type });
  return (
    <>
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
      <BestSellers showToast={showToast} />
      <SaleProducts showToast={showToast} />
    </>
  );
}
