import { useEffect, useRef, useState } from "react";
import { adminReviewsPath, reviewDate, reviewRequest, useReviews } from "../../api/reviews";
import AdminButton from "../../components/adminButton";
import "./style.scss";

export default function AdminProductReviewsPage() {
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const dialog = useRef(null);
  const trigger = useRef(null);
  const heading = useRef(null);
  const pending = useRef(null);
  const { data, loading, error: loadError, refresh } = useReviews(`${adminReviewsPath}?page=${page}`, true);

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (target && !dialog.current.open) dialog.current.showModal();
  }, [target]);

  function open(row, button) {
    trigger.current = button;
    setTarget(row);
    setError("");
    setNotice("");
  }

  async function confirm() {
    if (!target || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      await reviewRequest("patch", `${adminReviewsPath}/${target.review_id}/visibility`, {
        auth: true, signal: controller.signal, data: { is_visible: !target.is_visible },
      });
      if (controller.signal.aborted) return;
      setNotice(target.is_visible ? "Đã ẩn đánh giá." : "Đã khôi phục đánh giá.");
      trigger.current = heading.current;
      dialog.current.close();
      refresh();
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.response?.data?.message || "Không thể cập nhật. Vui lòng thử lại.");
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <section className="admin-product-reviews">
      <h1 ref={heading} tabIndex={-1}>Đánh giá sản phẩm</h1>
      <p>Kiểm duyệt đánh giá của khách hàng.</p>
      {notice && <p role="status">{notice}</p>}
      {loading && <p role="status">Đang tải đánh giá…</p>}
      {loadError && <p role="alert">Không thể tải đánh giá. <AdminButton onClick={refresh}>Thử lại</AdminButton></p>}
      {data && <>
        {data.items.length ? (
          <div className="admin-table-wrap" role="region" aria-label="Bảng đánh giá" tabIndex={0}>
            <table className="admin-table">
              <thead><tr>{["Sản phẩm", "Người đánh giá", "Số sao", "Nhận xét", "Ngày đánh giá", "Trạng thái", "Thao tác"]
                .map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
              <tbody>{data.items.map((row) => (
                <tr key={row.review_id}>
                  <td>{row.product_name}</td><td>{row.reviewer_name || "Khách hàng"}</td><td>{row.rating}/5</td>
                  <td className="admin-product-reviews__comment">{row.comment}</td>
                  <td><time dateTime={row.created_at}>{reviewDate(row.created_at)}</time></td>
                  <td><span className={row.is_visible ? "is-visible" : ""}>{row.is_visible ? "Đang hiển thị" : "Đã ẩn"}</span></td>
                  <td><AdminButton onClick={(event) => open(row, event.currentTarget)}>{row.is_visible ? "Ẩn" : "Khôi phục"}</AdminButton></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p>Chưa có đánh giá.</p>}
        {(page > 1 || data.total_reviews > data.limit) && <nav aria-label="Phân trang đánh giá">
          <AdminButton disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</AdminButton>
          <span>Trang {page} / {Math.ceil(data.total_reviews / data.limit)}</span>
          <AdminButton disabled={page * data.limit >= data.total_reviews} onClick={() => setPage(page + 1)}>Trang sau</AdminButton>
        </nav>}
      </>}
      <dialog ref={dialog} className="admin-product-reviews__dialog" aria-labelledby="review-moderation-title"
        onCancel={(event) => { if (pending.current) event.preventDefault(); }}
        onClose={() => {
          setTarget(null);
          trigger.current?.focus();
        }}>
        {target && <>
          <h2 id="review-moderation-title">{target.is_visible ? "Ẩn đánh giá?" : "Khôi phục đánh giá?"}</h2>
          <p>{target.product_name}</p>
          <p>{target.is_visible ? "Đánh giá sẽ biến mất khỏi trang sản phẩm và không còn được tính vào điểm trung bình."
            : "Đánh giá sẽ hiện trên trang sản phẩm và được tính lại vào điểm trung bình."}</p>
          {error && <p role="alert">{error}</p>}
          <footer>
            <AdminButton disabled={busy} onClick={() => dialog.current.close()}>Hủy</AdminButton>
            <AdminButton variant="primary" disabled={busy} onClick={confirm}>{busy ? "Đang cập nhật…"
              : target.is_visible ? "Xác nhận ẩn" : "Xác nhận khôi phục"}</AdminButton>
          </footer>
        </>}
      </dialog>
    </section>
  );
}
