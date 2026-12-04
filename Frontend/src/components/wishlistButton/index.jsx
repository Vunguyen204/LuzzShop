import { useRef, useState } from "react";
import { reloadWishlist, updateWishlist, useWishlist } from "../../api/wishlistState";
import OutlineIcon from "../header/OutlineIcon";
import "./style.scss";

export default function WishlistButton({ productId, showToast, className }) {
  const { items, signedIn, ready, failed } = useWishlist();
  const [saving, setSaving] = useState(false);
  const requestPending = useRef(false);
  const isLiked = items.some((item) => Number(item.product_id) === Number(productId));

  const toggle = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!signedIn) {
      showToast("Vui lòng đăng nhập để thêm yêu thích", "error");
      return;
    }
    if (requestPending.current) return;
    if (!ready) {
      if (failed) await reloadWishlist().catch(() => showToast("Không thể tải danh sách yêu thích", "error"));
      return;
    }
    requestPending.current = true;
    setSaving(true);
    try {
      await updateWishlist(productId, !isLiked);
      showToast(isLiked ? "Đã xóa khỏi danh sách yêu thích" : "Đã thêm vào danh sách yêu thích", "success");
    } catch (error) {
      console.log("Lỗi wishlist:", error);
      showToast("Cập nhật yêu thích thất bại", "error");
    } finally {
      requestPending.current = false;
      setSaving(false);
    }
  };

  return (
    <button type="button" className={`wishlist-button ${className}`} onClick={toggle}
      disabled={saving || (!ready && !failed)}
      aria-label={isLiked ? "Xóa khỏi danh sách yêu thích" : "Thêm vào danh sách yêu thích"}
      aria-pressed={isLiked}>
      <OutlineIcon name="heart" />
    </button>
  );
}
