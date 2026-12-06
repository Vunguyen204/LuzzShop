import { useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import ProductImage from "../../components/productImage";
import OrderShippingBreakdown from "../../components/orderShippingBreakdown";
import OrderStatusTimeline from "../../components/orderStatusTimeline";
import { apiUrl } from "../../config/api";
import { historicalMoney, nextOrderStatuses } from "./orderDetailValues";
import { orderStatuses, orderTimestamp } from "./orderListing";
import "../adminProductPage/productForm.scss";

const dates = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

function trapFocus(event) {
  if (event.key !== "Tab") return;
  const elements = [...event.currentTarget.querySelectorAll("button, select, [tabindex='0']")].filter((item) => !item.matches(":disabled"));
  const first = elements[0];
  const last = elements.at(-1);
  const active = document.activeElement;
  if ((event.shiftKey && (active === first || active.matches("[tabindex='-1']"))) || (!event.shiftKey && active === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}

function OrderItems({ items }) {
  if (!items.length) return <p>Chưa có dữ liệu sản phẩm trong đơn.</p>;
  return <div className="order-editor__table-wrap" role="region" aria-label="Bảng sản phẩm trong đơn" tabIndex={0}>
    <table className="admin-table order-editor__table">
      <thead><tr>{["Ảnh", "Tên sản phẩm", "Số lượng", "Đơn giá", "Thành tiền"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{items.map((item) => <tr key={item.order_detail_id}>
        <td><ProductImage className="admin-table__image" src={item.image_url} alt="" /></td>
        <th scope="row">
          {item.product_name}
          {(item.color || item.size) && <small>{[item.color, item.size === "<>" ? "Không áp dụng" : item.size].filter(Boolean).join(" · ")}</small>}
        </th>
        <td>{item.quantity}</td><td>{historicalMoney(item.price)}</td><td>{historicalMoney(item.subtotal)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

export default function OrderDetailModal({ id, opener, fallback, onClose, onStatusSaved }) {
  const [detail, setDetail] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const dialog = useRef(null);
  const confirmDialog = useRef(null);
  const heading = useRef(null);
  const closeButton = useRef(null);
  const pending = useRef(false);

  useEffect(() => {
    const modal = dialog.current;
    const alternative = fallback.current;
    modal.showModal();
    heading.current.focus({ preventScroll: true });
    return () => {
      modal.close();
      (opener.isConnected ? opener : alternative)?.focus({ preventScroll: true });
    };
  }, [opener, fallback]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(async () => {
      if (controller.signal.aborted) return;
      try {
        const { data } = await axios.get(apiUrl(`/api/orders/${id}`), { signal: controller.signal });
        if (controller.signal.aborted) return;
        setDetail(data);
        setDraft(data.order.status);
        setLoadError(false);
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      }
    });
    return () => controller.abort();
  }, [id, attempt]);

  const order = detail?.order;
  const needsReconciliation = order?.requires_variant_reconciliation === true;
  const choices = needsReconciliation ? [] : nextOrderStatuses(order?.status);
  const canSave = choices.includes(draft) && !saving;
  const close = () => { if (!pending.current) onClose(); };

  async function save() {
    if (pending.current || !canSave) return;
    pending.current = true;
    confirmDialog.current?.close();
    setSaving(true);
    setMessage(null);
    try {
      await axios.put(apiUrl(`/api/orders/${id}/status`), { status: draft });
      setDetail((current) => ({ ...current, order: { ...current.order, status: draft } }));
      onStatusSaved(id, draft);
      setMessage({ text: "Đã lưu trạng thái đơn hàng." });
      setAttempt((value) => value + 1);
      closeButton.current?.focus();
    } catch (error) {
      if (error.response?.data?.code === "ORDER_STOCK_RECONCILIATION_REQUIRED") {
        setDetail((current) => ({ ...current, order: { ...current.order, requires_variant_reconciliation: true } }));
      }
      setMessage({ error: true, text: error.response?.data?.message || "Không thể lưu trạng thái. Hãy thử lại." });
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return <>
    <dialog ref={dialog} aria-labelledby="order-editor-title" className="admin-modal__content product-editor order-editor"
      onCancel={(event) => { event.preventDefault(); close(); }} onKeyDown={trapFocus}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (!canSave || pending.current) return;
        if (draft === "Cancelled") confirmDialog.current.showModal();
        else void save();
      }} aria-busy={saving || (!detail && !loadError)}>
        <header className="admin-modal__header product-editor__header">
          <div><h3 id="order-editor-title" tabIndex={-1} ref={heading}>Chi tiết đơn hàng #DH{id}</h3>
            {order && <div className="order-editor__metadata">
              {orderTimestamp(order.order_date) !== null && <time dateTime={order.order_date}>{dates.format(new Date(order.order_date))}</time>}
              <span className={`admin-status admin-status--${order.status.toLowerCase()}`}>{orderStatuses[order.status] ?? order.status}</span>
            </div>}
          </div>
          <AdminButton ref={closeButton} icon="fa-xmark" variant="ghost" iconOnly onClick={close} aria-label="Đóng chi tiết đơn hàng" disabled={saving} />
        </header>
        <div className="product-editor__body">
          {loadError ? <div>
            <p role="alert">Không thể tải chi tiết đơn hàng.</p>
            <AdminButton onClick={() => { setLoadError(false); setAttempt((value) => value + 1); }}>Thử lại</AdminButton>
          </div> : !order ? <p role="status">Đang tải chi tiết đơn hàng…</p> : <>
            <div className="product-editor__grid order-editor__summary">
              <section className="order-editor__panel"><h4>Khách hàng và địa chỉ nhận hàng</h4>
                <strong>{order.full_name}</strong>
                {order.user_id === null && <span className="admin-order-guest">Khách vãng lai</span>}
                <p>{order.phone || "—"}</p><p>{order.shipping_address || "—"}</p>
              </section>
              <section className="order-editor__panel"><h4>Thanh toán</h4>
                <dl>
                  <div><dt>Phương thức</dt><dd>{order.payment_method || "—"}</dd></div>
                  <OrderShippingBreakdown order={order} money={historicalMoney} />
                  <div><dt>Tổng thanh toán</dt><dd className="order-editor__amount">{historicalMoney(order.total_amount)}</dd></div>
                </dl>
              </section>
            </div>
            <section className="order-editor__panel"><h4>Ghi chú đơn hàng</h4><p>{order.note || "Không có ghi chú."}</p></section>
            <section className="order-editor__panel"><h4>Sản phẩm trong đơn</h4><OrderItems items={detail.items} /></section>
            <OrderStatusTimeline status={order.status} history={detail.status_history} labels={orderStatuses} />
            <section className="order-editor__panel"><h4>Cập nhật trạng thái</h4>
              {needsReconciliation ? <p role="alert">
                Cần đối soát liên kết biến thể trước khi xác nhận, giao hàng, hoàn thành hoặc hủy đơn.
                Lịch sử đơn hàng vẫn có thể xem.
              </p> : choices.length ? <div className="product-editor__field">
                <label htmlFor="order-next-status">Trạng thái đơn hàng</label>
                <select id="order-next-status" value={draft} disabled={saving} onChange={(event) => { setDraft(event.target.value); setMessage(null); }}>
                  {[order.status, ...choices].map((status) => <option key={status} value={status}>{orderStatuses[status]}</option>)}
                </select>
              </div> : <p>Đơn hàng không còn trạng thái tiếp theo.</p>}
            </section>
          </>}
        </div>
        <footer className="product-editor__footer">
          {message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}
          <div><AdminButton disabled={saving} onClick={close}>Đóng</AdminButton>
            {choices.length > 0 && <AdminButton variant="primary" type="submit" disabled={!canSave} loading={saving}>Lưu trạng thái</AdminButton>}
          </div>
        </footer>
      </form>
    </dialog>
    <dialog className="admin-modal__content product-editor order-editor-confirm" ref={confirmDialog} aria-labelledby="order-cancel-title"
      onKeyDown={trapFocus} onClick={(event) => { if (event.target === event.currentTarget) confirmDialog.current.close(); }}>
      <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <header className="admin-modal__header product-editor__header"><h3 id="order-cancel-title">Xác nhận hủy đơn</h3></header>
        <div className="product-editor__body"><p>Bạn có chắc muốn hủy đơn hàng <strong>#DH{id}</strong>?</p></div>
        <footer className="product-editor__footer"><div>
          <AdminButton onClick={() => confirmDialog.current.close()}>Quay lại</AdminButton>
          <AdminButton type="submit" variant="danger">Xác nhận hủy đơn</AdminButton>
        </div></footer>
      </form>
    </dialog>
  </>;
}
