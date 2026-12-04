import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Breadcrumb from "../../components/breadcrumb";
import OutlineIcon from "../../components/header/OutlineIcon";
import ProductCard from "../../components/productCard";
import Toast from "../../components/toast";
import { reloadWishlist, useWishlist } from "../../api/wishlistState";
import "./style.scss";

export default function WishlistPage() {
  const { items, signedIn, ready, failed } = useWishlist();
  const [toast, setToast] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const toastTimer = useRef(null);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  function showToast(message, type) {
    clearTimeout(toastTimer.current);
    setToast({ message, type });
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  }

  async function retry() {
    setRetrying(true);
    try {
      await reloadWishlist();
    } catch {
      // Wishlist state publishes the request error.
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div className="wishlist-page">
      <Breadcrumb items={[{ label: "Sản phẩm yêu thích" }]} />
      <div className="wishlist-container">
        <div className="wishlist-heading">
          <div>
            <h1>Sản phẩm yêu thích</h1>
            {signedIn && ready && <p>{items.length} sản phẩm đã lưu</p>}
          </div>
          <Link to="/products">Tiếp tục mua sắm</Link>
        </div>

        {!signedIn && (
          <section className="wishlist-state">
            <OutlineIcon name="heart" />
            <p>Bạn cần đăng nhập để xem danh sách yêu thích.</p>
            <Link to="/login">Đăng nhập ngay</Link>
          </section>
        )}
        {signedIn && !ready && failed && !retrying && (
          <section className="wishlist-state">
            <p role="alert">Không thể tải danh sách yêu thích.</p>
            <button type="button" onClick={retry}>Thử lại</button>
          </section>
        )}
        {signedIn && !ready && (!failed || retrying) && (
          <div role="status" aria-label="Đang tải danh sách yêu thích">
            <div className="wishlist-grid" aria-hidden="true">
              {[1, 2, 3, 4].map((slot) => (
                <div className="wishlist-skeleton" key={slot}><div /><span /><span /></div>
              ))}
            </div>
          </div>
        )}
        {signedIn && ready && items.length === 0 && (
          <section className="wishlist-state">
            <OutlineIcon name="heart" />
            <h2>Danh sách yêu thích đang trống</h2>
            <p>Lưu những sản phẩm bạn yêu thích để dễ dàng tìm lại khi cần</p>
            <Link to="/products">Khám phá sản phẩm</Link>
          </section>
        )}
        {signedIn && ready && items.length > 0 && (
          <div className="wishlist-grid">
            {items.map((product) => (
              <ProductCard key={product.wishlist_id} product={product} showToast={showToast} purchaseOnDetail />
            ))}
          </div>
        )}
        {toast && <Toast {...toast} />}
      </div>
    </div>
  );
}
