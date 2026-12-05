import { useEffect, useState } from "react";
import axios from "axios";
import ProductCard from "../../components/productCard";
import { apiUrl } from "../../config/api";

export default function RelatedProducts({ productId, showToast }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const { data } = await axios.get(apiUrl(`/api/products/${productId}/related`), { signal });
        if (!signal.aborted && Array.isArray(data)) setItems(data);
      } catch {
        // Related products are optional. Keep detail and purchase controls available.
      }
    });
    return () => controller.abort();
  }, [productId]);

  if (!items.length) return null;

  return (
    <section className="related-products" aria-labelledby="related-products-heading">
      <h2 id="related-products-heading">Sản phẩm liên quan</h2>
      <div className="related-products__grid">
        {items.map((product) => (
          <ProductCard key={product.product_id} product={product} showToast={showToast} purchaseOnDetail />
        ))}
      </div>
    </section>
  );
}
