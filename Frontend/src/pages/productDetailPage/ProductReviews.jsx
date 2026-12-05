import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { reviewDate, reviewPath, reviewRequest, useReviews } from "../../api/reviews";
import { useStoreAccount } from "../../components/header/useStoreAccount";
import "./reviews.scss";

function ReviewForm({ review, path, onSaved, onConflict }) {
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);
  const length = [...comment.trim()].length;

  async function save(event) {
    event.preventDefault();
    if (pending.current) return;
    if (!rating || !length || length > 1000) {
      setError("Chọn 1–5 sao và nhập nhận xét dài từ 1 đến 1.000 ký tự.");
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      await reviewRequest(review ? "patch" : "post", path, {
        auth: true, signal: controller.signal, data: { rating, comment: comment.trim() },
      });
      if (!controller.signal.aborted) onSaved(Boolean(review));
    } catch (failure) {
      if (controller.signal.aborted) return;
      const status = failure.response?.status;
      if (status === 409) onConflict();
      else setError(failure.response?.data?.message || "Không thể lưu đánh giá. Vui lòng thử lại.");
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <form className="product-reviews__form" onSubmit={save} aria-busy={busy}>
      <h3>{review ? "Đánh giá của bạn" : "Viết đánh giá"}</h3>
      {review && !review.is_visible && <p>Đánh giá này đang bị ẩn. Chỉnh sửa vẫn giữ nguyên trạng thái ẩn.</p>}
      <fieldset disabled={busy}>
        <legend>Số sao</legend>
        <div className="product-reviews__options">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value}><input type="radio" name="review-rating" checked={rating === value}
              onChange={() => setRating(value)} /> {value} sao</label>
          ))}
        </div>
        <label htmlFor="review-comment">Nhận xét</label>
        <textarea id="review-comment" rows={4} value={comment} aria-describedby="review-count"
          onChange={(event) => setComment(event.target.value)} />
        <p id="review-count">{length.toLocaleString("vi-VN")} / 1.000 ký tự</p>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} type="submit">{busy ? "Đang lưu…" : review ? "Lưu chỉnh sửa" : "Gửi đánh giá"}</button>
    </form>
  );
}

function CustomerReview({ path, onSaved }) {
  const { data, error, loading, refresh } = useReviews(path, true);
  const [notice, setNotice] = useState("");
  return <>
    {notice && <p role="status">{notice}</p>}
    {loading && <p role="status">Đang kiểm tra quyền đánh giá…</p>}
    {error && <p role="alert">Không thể kiểm tra quyền đánh giá. <button onClick={refresh}>Thử lại</button></p>}
    {data && (data.can_review
      ? <ReviewForm review={data.review} path={path}
          onSaved={(edited) => {
            setNotice(edited ? "Đã lưu chỉnh sửa đánh giá." : "Đã gửi đánh giá.");
            refresh();
            onSaved();
          }}
          onConflict={() => {
            setNotice("Bạn đã đánh giá sản phẩm này. Bạn có thể chỉnh sửa đánh giá đã lưu.");
            refresh();
            onSaved();
          }} />
      : <p>Bạn cần mua sản phẩm này trong một đơn hàng đã hoàn thành để viết đánh giá.</p>)}
  </>;
}

export default function ProductReviews({ productId }) {
  const account = useStoreAccount();
  const [page, setPage] = useState(1);
  const path = reviewPath(productId);
  const { data, error, loading, refresh } = useReviews(`${path}?page=${page}`);
  return (
    <section className="product-reviews" aria-labelledby="product-reviews-heading">
      <h2 id="product-reviews-heading">Đánh giá sản phẩm</h2>
      {loading && <p role="status">Đang tải đánh giá…</p>}
      {error && <p role="alert">Không thể tải đánh giá. <button onClick={refresh}>Thử lại</button></p>}
      {data && <>
        {data.total_reviews ? (
          <p className="product-reviews__summary">
            <strong>{data.average_rating.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}/5</strong>
            <span>{data.total_reviews.toLocaleString("vi-VN")} lượt đánh giá</span>
          </p>
        ) : <p>Chưa có đánh giá.</p>}
        {data.items.map((review) => (
          <article className="product-reviews__item" key={review.review_id}>
            <header>
              <strong>Khách đã mua hàng</strong>
              <span aria-label={`${review.rating} trên 5 sao`}>{"★".repeat(review.rating)} <span aria-hidden="true">· {review.rating}/5</span></span>
              <time dateTime={review.created_at}>{reviewDate(review.created_at)}</time>
            </header>
            <p>{review.comment}</p>
          </article>
        ))}
        {(page > 1 || data.total_reviews > data.limit) && <nav className="product-reviews__pagination" aria-label="Phân trang đánh giá">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</button>
          <span>Trang {page} / {Math.ceil(data.total_reviews / data.limit)}</span>
          <button disabled={page * data.limit >= data.total_reviews} onClick={() => setPage(page + 1)}>Trang sau</button>
        </nav>}
      </>}
      {!account ? <p><Link to="/login">Đăng nhập</Link> để đánh giá sản phẩm.</p>
        : Number(account.role_id) === 2 ? <CustomerReview key={account.user_id} path={path + "/me"} onSaved={() => {
          setPage(1);
          refresh();
        }} /> : null}
    </section>
  );
}
