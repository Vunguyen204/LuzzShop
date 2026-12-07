import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Breadcrumb from "../../components/breadcrumb";
import Toast from "../../components/toast";
import ProductGallery from "./ProductGallery";
import ProductContent from "./ProductContent";
import RelatedProducts from "./RelatedProducts";
import PaddleRadarChart from "../../components/paddleRadarChart";
import ProductReviews from "./ProductReviews";
import OutlineIcon from "../../components/header/OutlineIcon";
import WishlistButton from "../../components/wishlistButton";
import { apiUrl } from "../../config/api";
import { productPricing } from "../../config/productPricing";
import "./style.scss";

const purchasePolicies = [
  ["quality", "Chất lượng", "Cam kết sản phẩm chính hãng"],
  ["delivery", "Giao hàng", "Giao hàng toàn quốc"],
  ["returns", "Đổi trả", "Đổi trả trong 7 ngày nếu lỗi sản phẩm"],
  ["support", "Tư vấn", "Hỗ trợ tư vấn chọn sản phẩm"],
];

function ProductDetail({ slug }) {
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [toast, setToast] = useState(null);
  const [buying, setBuying] = useState(false);
  const checkoutTimer = useRef(null);
  const pendingPurchase = useRef(null);
  const toastTimer = useRef(null);

  const showToast = (message, type = "success") => {
    clearTimeout(toastTimer.current);
    setToast({ message, type });
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  };

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      axios.get(apiUrl(`/api/products/slug/${slug}`), { signal }).then(({ data }) => {
        if (signal.aborted) return;
        setProduct(data);
        setSelectedVariant(data.variants?.find((variant) => Number(variant.stock) > 0) ?? data.variants?.[0] ?? null);
      }).catch((error) => {
        if (!signal.aborted) setLoadError(error.response?.status === 404 ? "not-found" : "error");
      });
    });
    return () => {
      controller.abort();
      pendingPurchase.current?.abort();
      clearTimeout(checkoutTimer.current);
      clearTimeout(toastTimer.current);
    };
  }, [slug, attempt]);

  if (loadError) {
    const notFound = loadError === "not-found";
    return (
      <section className="container product-detail-state">
        <h1 role="alert">{notFound ? "Không tìm thấy sản phẩm" : "Không thể tải sản phẩm"}</h1>
        <p>{notFound ? "Sản phẩm không tồn tại hoặc không còn được bán." : "Vui lòng kiểm tra kết nối và thử lại."}</p>
        {!notFound && <button type="button" onClick={() => {
          setLoadError(null);
          setAttempt((previous) => previous + 1);
        }}>Thử lại</button>}
        <Link to="/products">Quay lại danh sách sản phẩm</Link>
      </section>
    );
  }
  if (!product) return <p className="container product-detail-state" role="status">Đang tải sản phẩm...</p>;

  const { price, oldPrice, isSale, discount, savings } = productPricing(product);
  const variants = product.variants || [];
  const unavailable = variants.length === 0;
  const selectedColor = selectedVariant?.color || "";
  const selectedSize = selectedVariant?.size || "";

  const colors = [
    ...new Set(variants.map((item) => item.color).filter(Boolean)),
  ];

  const sizes = [
    ...new Set(
      variants
        .filter((item) => !selectedColor || item.color === selectedColor)
        .map((item) => item.size)
        .filter(Boolean),
    ),
  ];

  const currentStock = Number(selectedVariant?.stock || 0);
  const inStock = Boolean(selectedVariant?.variant_id) && Number.isSafeInteger(currentStock) && currentStock > 0;
  const canBuy = inStock && Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= currentStock;

  const currentImage = selectedVariant?.image_url || product.image_url;
  const currentSku = product.sku || `SP${product.product_id}`;
  const selectVariant = (variant) => {
    setSelectedVariant(variant);
    setQuantity(1);
  };

  const handleAddToCart = async (buyNow = false) => {
    if (pendingPurchase.current || checkoutTimer.current !== null) return;
    if (variants.length > 0 && !selectedVariant?.variant_id) {
      showToast("Vui lòng chọn phân loại sản phẩm", "warning");
      return false;
    }

    if (!inStock) {
      showToast("Sản phẩm đã hết hàng", "error");
      return false;
    }
    if (!canBuy) {
      showToast(`Chọn số lượng từ 1 đến ${currentStock} sản phẩm`, "error");
      return false;
    }

    const controller = new AbortController();
    pendingPurchase.current = controller;
    setBuying(true);
    try {
      const { data } = await axios.get(apiUrl(`/api/products/${product.product_id}`), { signal: controller.signal });
      if (controller.signal.aborted) return;
      const liveVariant = data.variants?.find((variant) => Number(variant.variant_id) === Number(selectedVariant.variant_id));
      const liveStock = Number(liveVariant?.stock ?? 0);
      if (!liveVariant || liveStock !== currentStock) {
        setProduct({ ...product, variants: data.variants });
        selectVariant(liveVariant ?? data.variants?.find((variant) => Number(variant.stock) > 0) ?? data.variants?.[0] ?? null);
      }
      if (!liveVariant || !Number.isSafeInteger(liveStock) || liveStock < 1) {
        showToast("Biến thể này không còn khả dụng để mua.", "error");
        return;
      }
      const cart = JSON.parse(localStorage.getItem("cart")) || [];

      const existingItem = cart.find(
        (item) =>
          Number(item.product_id) === Number(product.product_id) &&
          Number(item.variant_id) === Number(selectedVariant.variant_id),
      );

      const totalQuantity = Number(existingItem?.quantity ?? 0) + quantity;
      if (!Number.isSafeInteger(totalQuantity) || totalQuantity < 1 || totalQuantity > liveStock) {
        showToast(`Chỉ còn ${liveStock} sản phẩm trong kho`, "error");
        return;
      }
      if (existingItem) {
        existingItem.quantity = totalQuantity;
        existingItem.stock = liveStock;
      } else {
        cart.push({
          product_id: product.product_id,
          variant_id: selectedVariant.variant_id,
          product_name: product.product_name,
          sku: currentSku,
          color: selectedColor || null,
          size: selectedSize || null,
          price: product.price,
          old_price: product.old_price,
          image_url: currentImage,
          stock: liveStock,
          quantity,
        });
      }

      localStorage.setItem("cart", JSON.stringify(cart));
      window.dispatchEvent(new Event("cartUpdated"));
      showToast("Đã thêm vào giỏ hàng", "success");

      if (buyNow) {
        checkoutTimer.current = setTimeout(() => {
          checkoutTimer.current = null;
          navigate("/checkout");
        }, 500);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error.response?.status === 404) setLoadError("not-found");
      else showToast("Không thể thêm vào giỏ hàng. Vui lòng thử lại.", "error");
    } finally {
      pendingPurchase.current = null;
      if (!controller.signal.aborted && checkoutTimer.current === null) setBuying(false);
    }
  };

  const handleQuantityChange = (value) => {
    const newQuantity = Number(value);

    if (!inStock || buying) return;
    if (!newQuantity || newQuantity < 1) {
      setQuantity(1);
      return;
    }
    if (!Number.isSafeInteger(newQuantity)) return;

    if (newQuantity > currentStock) {
      showToast(`Chỉ còn ${currentStock} sản phẩm trong kho`, "error");
      setQuantity(currentStock);
      return;
    }

    setQuantity(newQuantity);
  };

  return (
    <div className="product-detail-page" data-purchase-page>
      <Breadcrumb items={[{ to: "/products", label: "Sản phẩm" }, { label: product.product_name }]} />

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <div className="product-detail-container">
        <div className="product-detail-media">
          <ProductGallery key={selectedVariant?.variant_id ?? "cover"}
            name={product.product_name} variantImage={selectedVariant?.image_url} productImage={product.image_url}
            discount={isSale ? discount : null} />
          <WishlistButton productId={product.product_id} showToast={showToast} className="product-images__wishlist" />
        </div>

        <div className="product-info">
          {product.brand_name && <p className="product-info__brand">{product.brand_name}</p>}
          <h1>{product.product_name}</h1>

          <div className="product-meta">
            <span>SKU <b>{currentSku}</b></span>
            <span className={inStock ? "stock" : "out-stock"}>{inStock ? "Còn hàng" : unavailable ? "Không khả dụng" : "Hết hàng"}</span>
          </div>

          <div className="price-box">
            <div className="price-box__amounts">
              <span className={isSale ? "current-price is-sale" : "current-price"}>{price.toLocaleString()}đ</span>
              {isSale && <span className="old-price">{oldPrice.toLocaleString()}đ</span>}
            </div>
            {isSale && (
              <p className="price-box__savings"><strong>Giảm {discount}%</strong> Tiết kiệm {savings.toLocaleString()}đ</p>
            )}
          </div>

          {product.description && <div className="short-desc">{product.description}</div>}

          {colors.length > 0 && (
            <div className="option-box">
              <h3>Màu sắc{selectedColor && <> <strong>{selectedColor}</strong></>}</h3>

              <div className="option-grid">
                {colors.map((color) => {
                  const choices = variants.filter((item) => item.color === color);
                  const soldOut = !choices.some((item) => Number(item.stock) > 0);
                  return (
                    <button type="button" key={color} className="option-choice"
                      aria-pressed={selectedColor === color}
                      aria-label={soldOut ? `${color}, hết hàng` : undefined}
                      data-sold-out={soldOut || undefined} disabled={buying}
                      onClick={() => selectVariant(choices[0])}>
                      {color}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {sizes.length > 0 && (
            <div className="option-box size-option-box">
              <h3>Kích thước{selectedSize && <> <strong>{selectedSize}</strong></>}</h3>

              <div className="size-grid">
                {sizes.map((size) => {
                  const variant = variants.find(
                    (item) =>
                      (item.color || "") === selectedColor && item.size === size,
                  );
                  const soldOut = !variant || Number(variant.stock) <= 0;

                  return (
                    <button
                      type="button"
                      key={size}
                      className="size-btn option-choice"
                      aria-pressed={selectedSize === size}
                      aria-label={soldOut ? `${size}, hết hàng` : undefined}
                      data-sold-out={soldOut || undefined}
                      disabled={soldOut || buying}
                      onClick={() => selectVariant(variant)}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="quantity-block">
            <label htmlFor="product-quantity">Số lượng</label>
            <div className="quantity-row">
              <button type="button" aria-label="Giảm số lượng"
                onClick={() => handleQuantityChange(quantity - 1)} disabled={quantity <= 1 || !inStock || buying}>−</button>
              <input id="product-quantity" type="number" inputMode="numeric" min="1" step="1"
                max={inStock ? currentStock : undefined} value={quantity} disabled={!inStock || buying}
                onChange={(e) => handleQuantityChange(e.target.value)} />
              <button type="button" aria-label="Tăng số lượng"
                onClick={() => handleQuantityChange(quantity + 1)} disabled={quantity >= currentStock || !inStock || buying}>+</button>
            </div>
            <p className="stock-note">{inStock ? `Còn ${currentStock} sản phẩm` : unavailable
              ? "Sản phẩm chưa có biến thể đang bán." : "Sản phẩm đã hết hàng"}</p>
          </div>

          <div className="action-buttons">
            <button
              type="button"
              className="buy-now"
              onClick={() => handleAddToCart(true)}
              disabled={!canBuy || buying}
              aria-busy={buying}
            >
              {buying ? "Đang chuyển…" : "Mua ngay"}
            </button>

            <button
              type="button"
              className="add-cart"
              onClick={() => handleAddToCart()}
              disabled={!canBuy || buying}
            >
              <OutlineIcon name="cart" />Thêm vào giỏ hàng
            </button>
          </div>

          <section className="support-box" aria-labelledby="purchase-policies-heading">
            <h2 id="purchase-policies-heading">Yên tâm mua hàng</h2>
            <ul>
              {purchasePolicies.map(([icon, title, text]) => (
                <li key={icon}><OutlineIcon name={icon} /><div><strong>{title}</strong><p>{text}</p></div></li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <ProductContent product={product} sku={currentSku} variant={selectedVariant} />
      <ProductReviews productId={product.product_id} />
      <PaddleRadarChart radar={product.reference_radar} productName={product.product_name} />
      <RelatedProducts key={product.product_id} productId={product.product_id} showToast={showToast} />
    </div>
  );
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  return <ProductDetail slug={slug} key={slug} />;
}
