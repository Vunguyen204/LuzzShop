import ProductImage from "../productImage";
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { apiUrl } from "../../config/api";
import { productPricing } from "../../config/productPricing";
import OutlineIcon from "../header/OutlineIcon";
import WishlistButton from "../wishlistButton";
import "./style.scss";

function ProductCard({ product, showToast, purchaseOnDetail = false }) {
  const navigate = useNavigate();
  const [addingToCart, setAddingToCart] = useState(false);
  const variantNavigation = useRef(null);
  const stock = Number(product.total_stock);
  const stockKnown = product.total_stock != null && String(product.total_stock).trim() !== "" && Number.isFinite(stock);
  const inStock = stockKnown && stock > 0;
  const productPath = `/products/${product.slug}`;
  useEffect(() => () => clearTimeout(variantNavigation.current), []);

  const handleAddToCart = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock || addingToCart) return;
    setAddingToCart(true);

    if (Number(product.total_variant) !== 1) {
      showToast("Vui lòng chọn phân loại sản phẩm", "warning");
      variantNavigation.current = setTimeout(() => {
        setAddingToCart(false);
        navigate(productPath);
      }, 500);
      return;
    }

    try {
      const res = await axios.get(
        apiUrl(`/api/products/${product.product_id}`),
      );

      const variant = res.data.variants?.[0];

      if (!variant) {
        showToast("Sản phẩm chưa có tồn kho", "error");
        return;
      }

      const stock = Number(variant.stock);

      if (!Number.isFinite(stock) || stock <= 0) {
        showToast("Sản phẩm đã hết hàng", "error");
        return;
      }

      const cart = JSON.parse(localStorage.getItem("cart")) || [];

      const existingItem = cart.find(
        (item) =>
          item.product_id === product.product_id &&
          item.variant_id === variant.variant_id,
      );

      if (existingItem) {
        if (Number(existingItem.quantity) >= stock) {
          showToast("Số lượng trong giỏ đã đạt tối đa tồn kho", "warning");
          return;
        }

        existingItem.quantity += 1;
      } else {
        cart.push({
          product_id: product.product_id,
          variant_id: variant.variant_id,

          product_name: product.product_name,
          sku: product.sku,

          color: variant.color || null,
          size: variant.size || null,

          price: product.price,
          old_price: product.old_price,

          image_url: variant.image_url || product.image_url,

          stock,
          quantity: 1,
        });
      }

      localStorage.setItem("cart", JSON.stringify(cart));
      showToast("Đã thêm vào giỏ hàng", "success");
      window.dispatchEvent(new Event("cartUpdated"));
    } catch (error) {
      console.log("Lỗi thêm giỏ hàng:", error);
      showToast("Thêm vào giỏ hàng thất bại", "error");
    } finally {
      setAddingToCart(false);
    }
  };

  const { price, oldPrice, isSale, discount } = productPricing(product);
  const priceKnown = product.price != null && String(product.price).trim() !== "" && Number.isFinite(price);

  return (
    <div className="product-card">
      <Link className="product-card__link" to={productPath}>
        <div className="product-card__image">
          {isSale && (
            <span className="sale-badge" aria-label={`Giảm ${discount}%`}>-{discount}%</span>
          )}

          <ProductImage
            src={product.image_url}
            alt=""
            loading="lazy"
            decoding="async"
          />
        </div>

        <div className="product-card__content">
          <span className="product-card__brand">{product.brand_name}</span>
          <h3 title={product.product_name}>{product.product_name}</h3>

          <div className="price-box">
            <span className={isSale ? "sale-price" : "current-price"}>
              {priceKnown ? `${price.toLocaleString()}đ` : "Chưa có giá"}
            </span>

            {isSale && <span className="old-price">{oldPrice.toLocaleString()}đ</span>}
          </div>
        </div>
      </Link>

      <WishlistButton className="product-card__wishlist" productId={product.product_id} showToast={showToast} />

      <div className="product-card__actions">
        <p className={`product-card__stock${inStock ? " is-available" : ""}`}>
          {inStock && <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 8 3 3 7-7" /></svg>}
          {inStock ? "Còn hàng" : stockKnown ? "Hết hàng" : "Chưa có thông tin tồn kho"}
        </p>
        {purchaseOnDetail && (!stockKnown || inStock) ? (
          <Link className="product-card__actions__add-cart-btn" to={productPath}>
            <OutlineIcon name="cart" />Xem để mua
          </Link>
        ) : <button
          type="button"
          className="product-card__actions__add-cart-btn"
          onClick={handleAddToCart}
          disabled={!inStock || addingToCart}
          aria-busy={addingToCart}
        >
          <OutlineIcon name="cart" />
          {addingToCart ? "Đang xử lý…" : "Thêm vào giỏ hàng"}
        </button>}
      </div>
    </div>
  );
}

export default ProductCard;
