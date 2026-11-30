import ProductImage from "../productImage";
import { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { apiUrl } from "../../config/api";
import { reloadWishlist, updateWishlist, useWishlist } from "../../api/wishlistState";
import "./style.scss";

function ProductCard({ product, showToast }) {
  const navigate = useNavigate();
  const handleAddToCart = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    try {
      if (Number(product.total_variant) !== 1) {
        showToast("Vui lòng chọn phân loại sản phẩm", "warning");

        setTimeout(() => {
          navigate(`/products/${product.slug}`);
        }, 500);

        return;
      }

      const res = await axios.get(
        apiUrl(`/api/products/${product.product_id}`),
      );

      const variant = res.data.variants?.[0];

      if (!variant) {
        showToast("Sản phẩm chưa có tồn kho", "error");
        return;
      }

      const stock = Number(variant.stock);

      if (stock <= 0) {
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
    }
  };

  const isSale =
    product.old_price && Number(product.old_price) > Number(product.price);

  const { items, signedIn, ready, failed } = useWishlist();
  const [savingWishlist, setSavingWishlist] = useState(false);
  const isLiked = items.some((item) => Number(item.product_id) === Number(product.product_id));
  const handleAddWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!signedIn) {
      showToast("Vui lòng đăng nhập để thêm yêu thích", "error");
      return;
    }

    if (savingWishlist) return;
    if (!ready) {
      if (failed) await reloadWishlist().catch(() => showToast("Không thể tải danh sách yêu thích", "error"));
      return;
    }
    setSavingWishlist(true);
    try {
      await updateWishlist(product.product_id, !isLiked);
      if (isLiked) {
        showToast("Đã xóa khỏi danh sách yêu thích", "success");
      } else {
        showToast("Đã thêm vào danh sách yêu thích", "success");
      }
    } catch (error) {
      console.log("Lỗi wishlist:", error);
      showToast("Cập nhật yêu thích thất bại", "error");
    } finally {
      setSavingWishlist(false);
    }
  };

  return (
    <div className="product-card">
      {/* <Link to={`/products/${product.product_id}`}> */}
      <Link to={`/products/${product.slug}`}>
        <div className="product-card__image">
          {isSale && (
            <div className="sale-badge">
              Giảm{" "}
              {Math.round(
                ((Number(product.old_price) - Number(product.price)) /
                  Number(product.old_price)) *
                  100,
              )}
              %
            </div>
          )}

          <ProductImage
            src={product.image_url}
            alt={product.product_name}
            loading="lazy"
            decoding="async"
          />
        </div>

        <div className="product-card__content">
          <h3>{product.product_name}</h3>

          <div className="price-box">
            <span className={isSale ? "sale-price" : "current-price"}>
              {Number(product.price).toLocaleString()}đ
            </span>

            <span className={isSale ? "old-price" : "old-price hidden"}>
              {isSale ? `${Number(product.old_price).toLocaleString()}đ` : "0đ"}
            </span>
          </div>
        </div>
      </Link>

      <div className="product-card__actions">
        <button
          className="product-card__actions__add-cart-btn"
          onClick={handleAddToCart}
          disabled={Number(product.total_stock) <= 0}
        >
          {Number(product.total_stock) <= 0 ? "Hết hàng" : "Thêm vào giỏ hàng"}
        </button>

        <button
          className="product-card__actions__wishlist-btn"
          onClick={handleAddWishlist}
          disabled={savingWishlist || (!ready && !failed)}
          aria-label={isLiked ? "Xóa khỏi danh sách yêu thích" : "Thêm vào danh sách yêu thích"}
          aria-pressed={isLiked}
          title="Thêm vào yêu thích"
        >
          <i className={`fa-${isLiked ? "solid" : "regular"} fa-heart`}></i>
        </button>
      </div>
    </div>
  );
}

export default ProductCard;
