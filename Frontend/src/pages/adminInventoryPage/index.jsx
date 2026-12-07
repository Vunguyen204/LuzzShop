import { useEffect, useRef, useState } from "react";
import http from "../../api/http";
import { apiUrl } from "../../config/api";
import AdminButton from "../../components/adminButton";
import "./style.scss";

const endpoint = apiUrl("/api/admin/inventory");
const labels = { checkout: "Đặt hàng", cancellation: "Hủy đơn", adjustment: "Điều chỉnh",
  opening: "Tồn ban đầu", import: "Nhập hàng loạt" };
const dates = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

function useInventoryPage(url, query, revision) {
  const [result, setResult] = useState(null);
  const key = JSON.stringify([url, query, revision]);
  useEffect(() => {
    const [endpoint, params] = JSON.parse(key);
    if (!endpoint) return;
    const controller = new AbortController();
    http.get(endpoint, { params, signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setResult({ key, data });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ key, error: error.response?.data?.message || "Không thể tải dữ liệu tồn kho." });
    });
    return () => controller.abort();
  }, [key]);
  return result?.key === key ? result : null;
}

function Pager({ page, onPage, next }) {
  if (page === 1 && !next) return null;
  return <div className="inventory-actions">
    <AdminButton disabled={page === 1} onClick={() => onPage(page - 1)}>Trang trước</AdminButton>
    <span>Trang {page}</span>
    <AdminButton disabled={!next} onClick={() => onPage(page + 1)}>Trang sau</AdminButton>
  </div>;
}

function InventoryDialog({ variant, mode, onClose, onSaved }) {
  const dialog = useRef(null);
  const pending = useRef(null);
  const request = useRef(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const history = useInventoryPage(mode === "history" ? `${endpoint}/${variant.variant_id}/movements` : "", { page }, revision);
  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element.showModal();
    return () => {
      pending.current?.abort();
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const clean = reason.trim();
    const quantity = Number(delta);
    if (!/^-?\d+$/.test(delta) || !quantity || Math.abs(quantity) > 2147483647 || clean.length < 3 || clean.length > 255) {
      setError("Nhập số nguyên khác 0 và lý do từ 3 đến 255 ký tự.");
      return;
    }
    const fingerprint = JSON.stringify([quantity, clean]);
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: crypto.randomUUID() };
    const controller = new AbortController();
    pending.current = controller;
    setSaving(true);
    setError("");
    try {
      await http.post(`${endpoint}/${variant.variant_id}/adjustments`, { quantity_delta: quantity, reason: clean }, {
        signal: controller.signal, headers: { "X-Inventory-Adjustment-Key": request.current.key },
      });
      if (!controller.signal.aborted) onSaved();
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.response?.data?.message || "Chưa nhận được xác nhận. Hãy thử lại với cùng số lượng và lý do.");
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return <dialog ref={dialog} className="inventory-dialog" aria-labelledby="inventory-dialog-title"
    onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}>
    <h3 id="inventory-dialog-title">{mode === "adjust" ? "Điều chỉnh tồn kho" : "Lịch sử tồn kho"}</h3>
    <p>{variant.product_name} · {variant.sku} · {[variant.color, variant.size].filter(Boolean).join(" / ")}</p>
    {mode === "adjust" ? <form onSubmit={submit} noValidate>
      <fieldset disabled={saving}>
        <p>Tồn tại lúc mở: <strong>{variant.stock}</strong></p>
        <label>Số lượng thay đổi<input name="quantity_delta" type="text" inputMode="text" placeholder="Ví dụ 5 hoặc -2"
          value={delta} onChange={(event) => setDelta(event.target.value)} /></label>
        <label>Lý do<textarea name="reason" maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      </fieldset>
      {error && <p role="alert" className="inventory-error">{error}</p>}
      <div className="inventory-actions"><AdminButton disabled={saving} onClick={onClose}>Hủy</AdminButton>
        <AdminButton type="submit" variant="primary" loading={saving}>Lưu điều chỉnh</AdminButton></div>
    </form> : <>
      {!history && <p role="status">Đang tải lịch sử…</p>}
      {history?.error && <p role="alert">{history.error} <AdminButton onClick={() => setRevision(revision + 1)}>Thử lại</AdminButton></p>}
      {history?.data && (history.data.items.length ? <ul className="inventory-history">
        {history.data.items.map((row) => <li key={row.movement_id}>
          <strong>{labels[row.movement_type]} · {row.quantity_delta > 0 ? "+" : ""}{row.quantity_delta}</strong>
          <span>{row.stock_before} → {row.stock_after}{row.order_id ? ` · Đơn #${row.order_id}` : ""}</span>
          <span>{row.reason}</span>
          <small>{dates.format(new Date(row.created_at))}{row.actor_user_id ? ` · Người thực hiện #${row.actor_user_id}` : ""}</small>
        </li>)}
      </ul> : <p>Chưa có biến động được ghi nhận.</p>)}
      <Pager page={page} next={history?.data?.has_next} onPage={setPage} />
      <div className="inventory-actions"><AdminButton onClick={onClose}>Đóng</AdminButton></div>
    </>}
  </dialog>;
}

export default function AdminInventoryPage() {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ search: "", stock: "", page: 1 });
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState("");
  const result = useInventoryPage(endpoint, filters, revision);
  const threshold = result?.data?.low_stock_threshold;
  return <section className="admin-taxonomy inventory-page">
    <header className="admin-taxonomy__header"><div><h2>Tồn kho</h2><p>Theo dõi số lượng và lịch sử theo biến thể sản phẩm.</p></div></header>
    <form className="inventory-filters" onSubmit={(event) => {
      event.preventDefault(); setFilters({ ...filters, search: search.trim(), page: 1 });
    }}>
      <input type="search" aria-label="Tìm biến thể" placeholder="Tên sản phẩm, SKU, màu hoặc kích thước" maxLength={100}
        value={search} onChange={(event) => setSearch(event.target.value)} />
      <select aria-label="Lọc tồn kho" value={filters.stock} onChange={(event) => setFilters({ ...filters, stock: event.target.value, page: 1 })}>
        <option value="">Tất cả tồn kho</option><option value="low">Tồn thấp</option><option value="out">Hết hàng</option><option value="available">Còn hàng trên ngưỡng</option>
      </select>
      <AdminButton type="submit" variant="primary">Tìm kiếm</AdminButton>
    </form>
    {notice && <p role="status">{notice}</p>}
    {!result && <p role="status">Đang tải tồn kho…</p>}
    {result?.error && <p role="alert">{result.error} <AdminButton onClick={() => setRevision(revision + 1)}>Thử lại</AdminButton></p>}
    {result?.data && <>
      {result.data.items.length ? <div className="admin-table-wrap" role="region" tabIndex={0} aria-label="Bảng tồn kho">
        <table className="admin-table"><thead><tr>{["Sản phẩm", "Biến thể", "Tồn kho", "Trạng thái", "Thao tác"].map((label) =>
          <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{result.data.items.map((row) => <tr key={row.variant_id}>
            <th scope="row">{row.product_name}<br /><small>{row.sku}</small></th>
            <td>#{row.variant_id} · {[row.color, row.size].filter(Boolean).join(" / ") || "—"}</td>
            <td>{row.stock}</td>
            <td><span className={`inventory-badge inventory-badge--${row.stock === 0 ? "out" : row.stock <= threshold ? "low" : "ok"}`}>
              {row.stock === 0 ? "Hết hàng" : row.stock <= threshold ? "Tồn thấp" : "Còn hàng"}</span></td>
            <td><div className="inventory-actions inventory-row-actions">
              <AdminButton size="sm" onClick={() => setEditor({ row, mode: "adjust" })}>Điều chỉnh</AdminButton>
              <AdminButton size="sm" variant="ghost" onClick={() => setEditor({ row, mode: "history" })}>Lịch sử</AdminButton>
            </div></td>
          </tr>)}</tbody>
        </table>
      </div> : <p>Không có biến thể phù hợp.</p>}
      <Pager page={filters.page} next={result.data.has_next} onPage={(page) => setFilters({ ...filters, page })} />
    </>}
    {editor && <InventoryDialog variant={editor.row} mode={editor.mode} onClose={() => setEditor(null)} onSaved={() => {
      setEditor(null); setNotice("Đã ghi điều chỉnh tồn kho."); setRevision(revision + 1);
    }} />}
  </section>;
}
