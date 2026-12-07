import { useEffect, useRef, useState } from "react";
import http from "../../api/http";
import { apiUrl } from "../../config/api";
import AdminButton from "../../components/adminButton";
import { shippingMoney } from "../checkOutPage/shippingQuote";
import { toVietnamInput, voucherDraft, voucherPayload, voucherStatus } from "./voucherForm";
import "../adminShippingPolicyPage/style.scss";
import "./style.scss";

const endpoint = apiUrl("/api/admin/vouchers");
const labels = { code: "Mã voucher", discount_value: "Giá trị giảm", minimum_subtotal: "Đơn tối thiểu (VNĐ)",
  maximum_discount: "Trần giảm (VNĐ)", starts_at: "Bắt đầu", ends_at: "Kết thúc",
  total_limit: "Hạn mức tổng", per_customer_limit: "Hạn mức mỗi khách" };
const time = (value) => toVietnamInput(value).replace("T", " ");
const reduction = (row) => row.discount_type === "percentage" ? `${Number(row.discount_value)}%` : shippingMoney(row.discount_value);
const displayLimit = (value) => value ?? "Không giới hạn";

function VoucherEditor({ initial, close, onSaved }) {
  const dialog = useRef(null);
  const pending = useRef(null);
  const [current, setCurrent] = useState(initial);
  const [draft, setDraft] = useState(() => voucherDraft(initial));
  const [validated, setValidated] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const { errors, data } = voucherPayload(draft);
  useEffect(() => {
    const node = dialog.current;
    const opener = document.activeElement;
    node.showModal();
    return () => {
      pending.current?.abort();
      node.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  async function save() {
    if (pending.current || conflict) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setConfirm(false);
    try {
      if (current) await http.put(`${endpoint}/${current.voucher_id}`,
        { ...data, expected_version: current.version }, { signal: controller.signal });
      else await http.post(endpoint, data, { signal: controller.signal });
      if (!controller.signal.aborted) onSaved();
    } catch (failure) {
      if (controller.signal.aborted) return;
      const response = failure.response?.data;
      if (failure.response?.status === 409 && response?.voucher) setConflict(response.voucher);
      else setError(response?.message || "Không thể lưu voucher. Vui lòng thử lại.");
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    setValidated(true);
    const first = Object.keys(errors)[0];
    if (first) return event.currentTarget.elements.namedItem(first)?.focus();
    if (current && current.is_active !== draft.is_active) setConfirm(true);
    else save();
  }

  function field(key) {
    const date = key === "starts_at" || key === "ends_at";
    const numeric = key !== "code" && !date;
    const invalid = validated && Boolean(errors[key]);
    return <label key={key}>{labels[key]}
      <input name={key} type={date ? "datetime-local" : "text"} step={date ? "0.001" : undefined}
        inputMode={numeric ? "numeric" : undefined} maxLength={key === "code" ? 32 : undefined}
        readOnly={key === "code" && Number(current?.usage_count) > 0} value={draft[key]}
        placeholder={["maximum_discount", "total_limit", "per_customer_limit"].includes(key) ? "Không giới hạn" : undefined}
        aria-invalid={invalid} aria-describedby={invalid ? `voucher-error-${key}` : undefined}
        onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} />
      {invalid && <small id={`voucher-error-${key}`} className="shipping-policy__error">{errors[key]}</small>}
    </label>;
  }

  return <dialog ref={dialog} className="shipping-policy__dialog voucher-editor" aria-labelledby="voucher-editor-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}>
    <form noValidate onSubmit={submit}>
      <h3 id="voucher-editor-title">{initial ? "Chỉnh sửa voucher" : "Tạo voucher"}</h3>
      <fieldset disabled={busy || confirm}>
        <div className="voucher-editor__fields">
          {field("code")}
          <label>Loại giảm<select value={draft.discount_type} onChange={(event) => setDraft({ ...draft, discount_type: event.target.value })}>
            <option value="fixed">Số tiền cố định (VNĐ)</option><option value="percentage">Phần trăm</option>
          </select></label>
          {field("discount_value")}{field("minimum_subtotal")}
          {draft.discount_type === "percentage" && field("maximum_discount")}
          {field("total_limit")}{field("per_customer_limit")}{field("starts_at")}{field("ends_at")}
        </div>
        <small>Ngày giờ theo Việt Nam (UTC+7).</small>
        <label className="shipping-policy__status"><input type="checkbox" checked={draft.is_active}
          onChange={(event) => setDraft({ ...draft, is_active: event.target.checked })} /> Cho phép sử dụng voucher</label>
      </fieldset>
      {error && <p className="shipping-policy__error" role="alert">{error}</p>}
      {conflict && <div className="shipping-policy__warning" role="alert">
        <p>Voucher đã thay đổi. Bản bạn đang sửa được giữ lại.</p>
        <p>Cấu hình mới nhất (phiên bản {conflict.version}): {conflict.code}, giảm {reduction(conflict)},
          đơn tối thiểu {shippingMoney(conflict.minimum_subtotal)}, trần giảm {conflict.maximum_discount == null ? "không giới hạn" : shippingMoney(conflict.maximum_discount)},
          từ {time(conflict.starts_at)} đến {time(conflict.ends_at)}, hạn mức tổng {displayLimit(conflict.total_limit)},
          mỗi khách {displayLimit(conflict.per_customer_limit)}, {voucherStatus(conflict)}.</p>
        <AdminButton onClick={() => {
          if (conflict.usage_count > 0) setDraft((previous) => ({ ...previous, code: conflict.code }));
          setCurrent(conflict); setConflict(null);
        }}>Đã xem, tiếp tục sửa</AdminButton>
      </div>}
      {confirm && <div className="shipping-policy__warning">
        <p>{draft.is_active ? "Bật lại voucher này?" : "Tắt voucher cho các đơn mới? Lượt đã dùng được giữ."}</p>
        <AdminButton onClick={() => setConfirm(false)}>Quay lại</AdminButton>{" "}
        <AdminButton variant={draft.is_active ? "primary" : "danger"} onClick={save}>Xác nhận thay đổi</AdminButton>
      </div>}
      <div className="shipping-policy__actions">
        <AdminButton disabled={busy} onClick={close}>Hủy</AdminButton>
        <AdminButton loading={busy} disabled={Boolean(conflict) || confirm} type="submit" variant="primary">Lưu voucher</AdminButton>
      </div>
    </form>
  </dialog>;
}

export default function AdminVoucherPage() {
  const [page, setPage] = useState(1);
  const [revision, reload] = useState(0);
  const [result, setResult] = useState(null);
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    http.get(endpoint, { params: { page }, signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setResult({ page, revision, data });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ page, revision, error: error.response?.data?.message || "Không thể tải danh sách voucher." });
    });
    return () => controller.abort();
  }, [page, revision]);
  const current = result?.page === page && result.revision === revision ? result : null;

  return <section className="admin-taxonomy voucher-admin">
    <header className="admin-taxonomy__header"><div>
      <h2>Quản lý voucher</h2><p>Thiết lập mã giảm giá toàn đơn cho khách hàng đã đăng nhập.</p>
    </div><AdminButton variant="primary" onClick={() => setEditor({ row: null })}>Tạo voucher</AdminButton></header>
    {notice && <p role="status">{notice}</p>}
    {!current && <p role="status">Đang tải voucher…</p>}
    {current?.error && <div className="admin-error-state"><p role="alert">{current.error}</p>
      <AdminButton onClick={() => reload(revision + 1)}>Thử lại</AdminButton></div>}
    {current?.data && <>
      {!current.data.items.length ? <p>Chưa có voucher.</p> : <div className="admin-table-wrap" role="region" aria-label="Danh sách voucher" tabIndex={0}>
        <table className="admin-table"><thead><tr>{["Mã", "Giảm giá", "Đơn tối thiểu", "Hiệu lực (UTC+7)", "Lượt đã dùng / Hạn mức", "Trạng thái", "Thao tác"]
          .map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{current.data.items.map((row) => <tr key={row.voucher_id}>
            <th scope="row">{row.code}</th><td>{reduction(row)}</td><td>{shippingMoney(row.minimum_subtotal)}</td>
            <td>{time(row.starts_at)}<br />{time(row.ends_at)}</td>
            <td>{row.usage_count} / {displayLimit(row.total_limit)}<br /><small>Mỗi khách {displayLimit(row.per_customer_limit)}</small></td>
            <td>{voucherStatus(row)}</td><td><AdminButton size="sm" onClick={() => setEditor({ row })}>Sửa</AdminButton></td>
          </tr>)}</tbody></table>
      </div>}
      {(page > 1 || current.data.has_next) && <div className="shipping-policy__actions">
        <AdminButton disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</AdminButton>
        <span>Trang {page}</span>
        <AdminButton disabled={!current.data.has_next} onClick={() => setPage(page + 1)}>Trang sau</AdminButton>
      </div>}
    </>}
    {editor && <VoucherEditor initial={editor.row} close={() => setEditor(null)} onSaved={() => {
      setNotice("Đã lưu voucher."); setEditor(null); reload(revision + 1);
    }} />}
  </section>;
}
