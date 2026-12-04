import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCatalog } from "../../api/productApi";
import { useStoreCategories } from "../../config/parentCategories";
import { categoryDestination, categoryTree } from "../header/navigation.js";
import ProductImage from "../productImage";
import "./style.scss";

function CategoryCard({ category }) {
  const [art, setArt] = useState(null);
  const categoryGroup = [category.slug, ...category.children.map((child) => child.slug)].join(",");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const query = new URLSearchParams({ category: categoryGroup, limit: "3" });
    // React Strict Mode replays the effect before the first request is needed.
    queueMicrotask(() => {
      if (signal.aborted) return;
      getCatalog(query, signal).then(({ items }) => {
        if (!signal.aborted) {
          const images = items.filter((item) => item.image_url);
          setArt({ categoryGroup, primary: images[0]?.image_url, secondary: images[1]?.image_url });
        }
      }).catch(() => undefined);
    });
    return () => controller.abort();
  }, [categoryGroup]);

  const images = art?.categoryGroup === categoryGroup ? art : null;
  return (
    <Link to={categoryDestination(category)} className="category-card">
      <div className="category-card__media">
        <ProductImage src={images?.primary} secondarySrc={images?.secondary} alt="" loading="lazy" decoding="async" />
      </div>
      <div className="category-card__body">
        <h3>{category.category_name}</h3>
        <span>Khám phá <i className="fa-solid fa-arrow-right" aria-hidden="true" /></span>
      </div>
    </Link>
  );
}

export default function CategorySection() {
  const categories = categoryTree(useStoreCategories());

  return (
    <section className="category-section" aria-labelledby="featured-categories-heading">
      <div className="category-section__inner">
        <h2 id="featured-categories-heading">KHÁM PHÁ DANH MỤC</h2>
        <p>Trang bị cho mọi trận đấu của bạn.</p>
        <div className="category-grid">
          {categories.map((category) => <CategoryCard key={category.category_id} category={category} />)}
        </div>
      </div>
    </section>
  );
}
