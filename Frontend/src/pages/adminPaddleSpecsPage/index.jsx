import ProductImage from "../../components/productImage";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AdminButton from "../../components/adminButton";
import OutlineIcon from "../../components/header/OutlineIcon";
import { paddleSpecListing } from "./listing";
import { createPaddleSpec, getApiError, listPaddleSpecs } from "../../api/paddleSpecApi";
import {
  CONFIDENCE_LABELS, VERIFICATION_STATUS_LABELS,
  radarStatusLabel, statusLabel,
} from "../../config/paddleSpecs";
import "./style.scss";

function Progress({ value, evidence }) {
  if (value == null || value === "" || !Number.isFinite(Number(value))) return <span>—</span>;
  return <div className={`paddle-progress${evidence ? " paddle-progress--evidence" : ""}`}>
    <div aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(Number(value), 100))}%` }} /></div>
    <strong>{value}%</strong>
  </div>;
}

const AdminPaddleSpecsPage = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [params, setParams] = useSearchParams();
  const [creatingId, setCreatingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const creating = useRef(false);
  const navigate = useNavigate();
  const search = params.get("search") || "";
  const status = params.get("status") || "";
  const brand = params.get("brand") || "";
  const listing = paddleSpecListing(items, { search, status, brand, page: params.get("page") });
  const brands = new Map(items.filter((item) => item.brand_slug && item.brand_name).map((item) => [item.brand_slug, item.brand_name]));

  const setFilter = (key, value) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    return next;
  }, { replace: true });
  const showPage = (page) => {
    const next = new URLSearchParams(params);
    if (page === 1) next.delete("page");
    else next.set("page", page);
    setParams(next);
  };

  const load = async () => {
    setLoading(true);
    setError("");
    try { setItems(await listPaddleSpecs()); }
    catch (requestError) { setError(getApiError(requestError, "Không thể tải danh sách thông số vợt.")); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const openItem = async (item) => {
    if (creating.current) return;
    const destination = { pathname: `/admin/paddle-specs/${item.product_id}`, search: params.toString() };
    if (item.paddle_spec_id) return navigate(destination);
    creating.current = true;
    setCreatingId(item.product_id);
    setActionError("");
    try {
      await createPaddleSpec(item.product_id);
      navigate(destination);
    } catch (requestError) {
      setActionError(getApiError(requestError, "Không thể tạo hồ sơ thông số vợt."));
    } finally {
      creating.current = false;
      setCreatingId(null);
    }
  };

  const stats = [
    ["Tổng sản phẩm vợt", "paddle", items.length],
    ["Chưa có hồ sơ", "package", items.filter((item) => !item.paddle_spec_id).length],
    ["Hồ sơ bản nháp", "bookmark", items.filter((item) => item.verification_status === "DRAFT").length],
    ["Đã xác minh kỹ thuật", "quality", items.filter((item) => item.quality?.technical_verified).length],
    ["Đủ điều kiện tư vấn", "account", items.filter((item) => item.quality?.recommendation_eligible).length],
    ["Finder sẵn sàng", "search", items.filter((item) => item.quality?.finder_ready).length],
  ];

  return (
    <section className="admin-paddles">
      <header className="admin-paddles__header"><div><h2>Thông số vợt</h2><p>Quản lý dữ liệu kỹ thuật có kiểm chứng. Radar là đánh giá bổ sung và không bắt buộc để tham gia tư vấn.</p></div></header>

      <div className="admin-paddles__stats" aria-label="Thống kê toàn bộ hồ sơ">
        {stats.map(([label, icon, value]) => <article key={label}><span><OutlineIcon name={icon} />{label}</span>
          <strong>{loading || error ? "—" : value}</strong></article>)}
      </div>

      <div className="admin-paddles__toolbar" role="group" aria-label="Bộ lọc hồ sơ vợt">
        <label><OutlineIcon name="search" /><input type="search" aria-label="Tìm sản phẩm theo tên hoặc SKU"
          value={search} onChange={(event) => setFilter("search", event.target.value)} placeholder="Tìm theo tên sản phẩm hoặc SKU" /></label>
        <select value={status} onChange={(event) => setFilter("status", event.target.value)} aria-label="Lọc trạng thái thông số">
          <option value="">Tất cả trạng thái</option>
          {Object.entries(VERIFICATION_STATUS_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
        <select value={brand} onChange={(event) => setFilter("brand", event.target.value)} aria-label="Lọc theo thương hiệu">
          <option value="">Tất cả thương hiệu</option>
          {[...brands].map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
        </select>
        <AdminButton variant="ghost" icon="fa-rotate-left" onClick={() => setParams({}, { replace: true })}>Xóa bộ lọc</AdminButton>
      </div>

      {actionError && <p className="admin-paddles__alert" role="alert">{actionError}</p>}
      {error && <div className="admin-paddles__alert" role="alert"><span>{error}</span><AdminButton size="sm" icon="fa-rotate-right" onClick={load}>Thử lại</AdminButton></div>}
      {loading ? <p className="admin-paddles__state" role="status">Đang tải dữ liệu…</p> : !error && <>
        <p className="admin-paddles__count" role="status">{listing.total ? `Hiển thị ${listing.from}–${listing.to} trong ${listing.total} sản phẩm` : "0 kết quả"}</p>
        {!listing.total ? <div className="admin-paddles__state"><OutlineIcon name="search" /><h3>Không có sản phẩm phù hợp</h3></div>
          : <div className="admin-paddles__table-wrap" role="region" aria-label="Bảng thông số vợt có thể cuộn" tabIndex={0}><table className="admin-paddles__table">
          <thead><tr><th>Sản phẩm</th><th>Trạng thái kỹ thuật</th><th>Độ đầy đủ</th><th>Độ phủ bằng chứng</th><th>Tư vấn</th><th>Radar</th><th>Finder</th><th>Thao tác</th></tr></thead>
          <tbody>{listing.items.map((item) => {
            const state = item.verification_status || "NONE";
            const quality = item.quality || {};
            const completeness = quality.technical_completeness ?? quality.completeness ?? item.data_completeness;
            return <tr key={item.product_id}>
              <td><div className="admin-paddles__product"><ProductImage src={item.image_url} alt="" /><div><strong>{item.product_name}</strong><span>{item.brand_name || "Chưa có thương hiệu"} · {item.sku || `#${item.product_id}`}</span><small>{Number(item.price).toLocaleString("vi-VN")}đ · Tồn {Number(item.total_stock || 0)}</small></div></div></td>
              <td><span className={`paddle-status paddle-status--${state.toLowerCase()}`}>{statusLabel(state)}</span></td>
              <td><Progress value={completeness} /></td>
              <td><Progress value={quality.technical_evidence_coverage} evidence /></td>
              <td><span className={`paddle-ready ${quality.recommendation_eligible ? "is-ready" : ""}`}><i className={`fa-solid ${quality.recommendation_eligible ? "fa-circle-check" : "fa-circle-minus"}`} /> {quality.recommendation_eligible ? "Đủ điều kiện" : "Chưa đủ"}</span></td>
              <td><span className={`paddle-radar-state ${quality.radar_ready ? "is-ready" : ""}`}>{radarStatusLabel(quality.radar_status)}<small>{quality.radar_coverage == null ? "—" : `${quality.radar_coverage}%`} · {CONFIDENCE_LABELS[quality.radar_confidence] || "Chưa có dữ liệu"}</small></span></td>
              <td><span className={`paddle-ready ${quality.finder_ready ? "is-ready" : ""}`}><i className={`fa-solid ${quality.finder_ready ? "fa-circle-check" : "fa-circle-minus"}`} /> {quality.finder_ready ? "Sẵn sàng" : "Chưa sẵn sàng"}</span></td>
              <td><AdminButton size="sm" variant={item.paddle_spec_id ? "secondary" : "primary"} icon={item.paddle_spec_id ? "fa-pen-to-square" : "fa-plus"} disabled={creatingId !== null} loading={creatingId === item.product_id} onClick={() => openItem(item)}>{item.paddle_spec_id ? "Mở hồ sơ" : "Tạo hồ sơ"}</AdminButton></td>
            </tr>;
          })}</tbody>
        </table></div>}
        {listing.pages > 1 && <nav className="admin-paddles__pagination" aria-label="Phân trang thông số vợt">
          <AdminButton disabled={listing.page === 1} onClick={() => showPage(listing.page - 1)}>Trang trước</AdminButton>
          {Array.from({ length: listing.pages }, (_, index) => index + 1).map((page) => <AdminButton key={page}
            aria-label={`Trang ${page}`} aria-current={page === listing.page ? "page" : undefined}
            variant={page === listing.page ? "primary" : "secondary"} onClick={() => showPage(page)}>{page}</AdminButton>)}
          <AdminButton disabled={listing.page === listing.pages} onClick={() => showPage(listing.page + 1)}>Trang sau</AdminButton>
        </nav>}
      </>}
    </section>
  );
};

export default AdminPaddleSpecsPage;
