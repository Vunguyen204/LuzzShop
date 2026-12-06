import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import OutlineIcon from "../../components/header/OutlineIcon";
import ProductImage from "../../components/productImage";
import OrderShippingBreakdown from "../../components/orderShippingBreakdown";
import OrderStatusTimeline from "../../components/orderStatusTimeline";
import { apiUrl } from "../../config/api";

const statuses = {
  Pending: "Chờ xác nhận",
  Confirmed: "Đã xác nhận",
  Shipping: "Đang giao",
  Completed: "Hoàn thành",
  Cancelled: "Đã hủy",
};

const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const date = new Intl.DateTimeFormat("vi-VN");
const formatDate = (value) => value && Number.isFinite(Date.parse(value)) ? date.format(new Date(value)) : "—";
const formatMoney = (value) => value != null && value !== "" && Number.isFinite(Number(value)) ? money.format(Number(value)) : "—";

function Status({ value }) {
  return <span className="order-badge" data-status={value}>{statuses[value] || value || "Chưa có trạng thái"}</span>;
}

function OrderDialog({ title, onClose, busy, children }) {
  const dialog = useRef(null);

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => { if (node.open) node.close(); };
  }, []);

  return (
    <dialog ref={dialog} className="profile-order-dialog" aria-label={title}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
      <div className="order-dialog-heading">
        <h2>{title}</h2>
        <button type="button" aria-label="Đóng" disabled={busy} onClick={onClose}>
          <OutlineIcon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function OrderDetails({ order }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(null);

  useEffect(() => {
    let current = true;
    request.current ??= axios.get(apiUrl(`/api/orders/${order.order_id}/detail?include_tracking=1`));
    request.current.then(
      ({ data }) => { if (current) setResult(Array.isArray(data) ? { items: data } : data); },
      () => { if (current) setResult({ error: true }); },
    );
    return () => { current = false; };
  }, [order.order_id, attempt]);

  return (
    <>
      <div className="order-detail-meta"><span>Ngày đặt {formatDate(order.order_date)}</span><Status value={result?.status || order.status} /></div>
      {Array.isArray(result?.status_history) && <OrderStatusTimeline
        status={result.status} history={result.status_history} labels={statuses} />}
      <section className="order-detail-section">
        <h3>Thông tin người nhận</h3>
        {order.full_name && <p>{order.full_name}</p>}
        {order.phone && <p>{order.phone}</p>}
        {order.shipping_address && <p>{order.shipping_address}</p>}
        {!order.full_name && !order.phone && !order.shipping_address && <p>Chưa có thông tin người nhận.</p>}
      </section>
      <section className="order-detail-section">
        <h3>Sản phẩm đã đặt</h3>
        {!result && <p role="status">Đang tải sản phẩm…</p>}
        {result?.error && (
          <p role="alert">Không thể tải sản phẩm.{" "}
            <button type="button" onClick={() => {
              request.current = null;
              setResult(null);
              setAttempt((value) => value + 1);
            }}>Thử lại</button>
          </p>
        )}
        {result?.items?.length === 0 && <p>Chưa có thông tin sản phẩm.</p>}
        {result?.items?.length > 0 && (
          <ul className="order-detail-items">
            {result.items.map((item) => (
              <li key={item.order_detail_id}>
                {item.image_url && (
                  <ProductImage src={item.image_url.startsWith("/uploads/products/") ? item.image_url : `/uploads/products/${item.brand_slug}/${item.image_url}`} alt="" />
                )}
                <div>
                  <strong>{item.product_name || "Sản phẩm"}</strong>
                  {item.variant_id != null && <p>Mã biến thể #{item.variant_id}</p>}
                  <p>Số lượng {item.quantity} · Đơn giá {formatMoney(item.price)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <dl className="order-detail-summary">
        {order.payment_method && <div><dt>Phương thức thanh toán</dt><dd>{order.payment_method === "COD" ? "Thanh toán khi nhận hàng (COD)" : order.payment_method}</dd></div>}
        {order.note && <div><dt>Ghi chú</dt><dd>{order.note}</dd></div>}
        <OrderShippingBreakdown order={order} money={formatMoney} />
        <div><dt>Tổng thanh toán</dt><dd><strong>{formatMoney(order.total_amount)}</strong></dd></div>
      </dl>
    </>
  );
}

export default function OrderHistory({ user, active }) {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState("");
  const [detailId, setDetailId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const [listStatus, setListStatus] = useState("loading");
  const orderRequest = useRef(null);
  const cancelPending = useRef(false);
  const detailTrigger = useRef(null);
  const cancelTrigger = useRef(null);
  const heading = useRef(null);
  const id = user.user_id;

  useEffect(() => {
    if (!active || listStatus !== "loading") return;
    orderRequest.current ??= axios.get(apiUrl(`/api/orders/user/${id}`));
    let current = true;
    orderRequest.current.then(
      ({ data }) => {
        if (!current) return;
        setOrders(data);
        setListStatus("ready");
      },
      () => { if (current) setListStatus("error"); },
    );
    return () => { current = false; };
  }, [active, id, listStatus]);

  const detail = orders.find((order) => order.order_id === detailId);
  const confirmOrder = orders.find((order) => order.order_id === confirmId);
  const canCancel = (order) => order?.status === "Pending" &&
    (Number(user.role_id) === 1 || Number(order.user_id) === Number(id));

  function restoreFocus(trigger) {
    requestAnimationFrame(() => {
      const fallback = document.querySelector(".profile-order-dialog[open] .order-dialog-heading button") || heading.current;
      (trigger?.isConnected && trigger.getClientRects().length ? trigger : fallback)?.focus();
    });
  }

  function closeDetail() {
    setDetailId(null);
    restoreFocus(detailTrigger.current);
  }

  function closeConfirmation() {
    setConfirmId(null);
    setFeedback(null);
    restoreFocus(cancelTrigger.current);
  }

  function askCancel(event, order) {
    cancelTrigger.current = event.currentTarget;
    setFeedback(null);
    setConfirmId(order.order_id);
  }

  async function cancelOrder() {
    if (cancelPending.current || !canCancel(confirmOrder)) return;
    cancelPending.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await axios.patch(apiUrl(`/api/orders/${confirmId}/cancel`), {});
      setOrders((previous) => previous.map((order) => order.order_id === confirmId ? { ...order, status: "Cancelled" } : order));
      setConfirmId(null);
      setFeedback({ message: `Đã hủy đơn hàng #${confirmId}.` });
      restoreFocus(cancelTrigger.current);
    } catch (error) {
      setFeedback({ error: true, message: error.response?.data?.message || "Không thể hủy đơn hàng. Vui lòng thử lại." });
    } finally {
      cancelPending.current = false;
      setBusy(false);
    }
  }

  const visibleOrders = filter ? orders.filter((order) => order.status === filter) : orders;
  return (
    <section className="order-info order-history" hidden={!active} aria-labelledby="order-history-heading">
      <h2 id="order-history-heading" tabIndex={-1} ref={heading}>Đơn hàng của tôi</h2>
      <p className="profile-description">Quản lý và xem thông tin các đơn hàng đã đặt</p>
      {listStatus === "loading" && <p className="order-history-state" role="status">Đang tải đơn hàng…</p>}
      {listStatus === "error" && (
        <div className="order-history-state">
          <p role="alert">Không thể tải danh sách đơn hàng.</p>
          <button type="button" onClick={() => { orderRequest.current = null; setListStatus("loading"); }}>Thử lại</button>
        </div>
      )}
      {listStatus === "ready" && orders.length === 0 && (
        <div className="order-history-state"><p>Bạn chưa có đơn hàng nào.</p><Link to="/products">Khám phá sản phẩm</Link></div>
      )}
      {listStatus === "ready" && orders.length > 0 && (
        <>
          <div className="order-filters" role="group" aria-label="Trạng thái đơn hàng">
            {[["", "Tất cả"], ...Object.entries(statuses)].map(([status, label]) => (
              <button type="button" key={status} aria-pressed={filter === status} onClick={() => setFilter(status)}>{label}</button>
            ))}
          </div>
          {feedback && !confirmOrder && <p className="order-message" role="status">{feedback.message}</p>}
          {visibleOrders.length === 0 ? (
            <p className="order-history-state" role="status">Không có đơn hàng thuộc trạng thái này.</p>
          ) : (
            <ul className="order-card-list">
              {visibleOrders.map((order) => (
                <li className="order-card" key={order.order_id}>
                  <div className="order-card-heading"><h3>Đơn hàng #{order.order_id}</h3><Status value={order.status} /></div>
                  <dl><div><dt>Ngày đặt</dt><dd>{formatDate(order.order_date)}</dd></div>
                    <div><dt>Tổng giá trị</dt><dd>{formatMoney(order.total_amount)}</dd></div></dl>
                  <div className="order-history-actions">
                    <button type="button" onClick={(event) => {
                      detailTrigger.current = event.currentTarget;
                      setDetailId(order.order_id);
                    }}>Xem chi tiết</button>
                    {canCancel(order) && <button type="button" className="order-danger" onClick={(event) => askCancel(event, order)}>Hủy đơn hàng</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {active && detail && (
        <OrderDialog title={`Chi tiết đơn hàng #${detail.order_id}`} onClose={closeDetail}>
          <OrderDetails key={detail.order_id} order={detail} />
          {feedback && !confirmOrder && <p className="order-message" role="status">{feedback.message}</p>}
          {canCancel(detail) && <div className="order-history-actions">
            <button type="button" className="order-danger" onClick={(event) => askCancel(event, detail)}>Hủy đơn hàng</button>
          </div>}
        </OrderDialog>
      )}
      {active && confirmOrder && (
        <OrderDialog title={`Hủy đơn hàng #${confirmId}?`} onClose={closeConfirmation} busy={busy}>
          <p>Vui lòng xác nhận nếu bạn muốn hủy đơn hàng này.</p>
          {feedback?.error && <p className="order-error" role="alert">{feedback.message}</p>}
          <div className="order-history-actions">
            <button type="button" onClick={closeConfirmation} disabled={busy}>Giữ đơn hàng</button>
            <button type="button" className="order-danger order-danger--solid" disabled={busy} aria-busy={busy} onClick={cancelOrder}>
              {busy ? "Đang hủy…" : "Xác nhận hủy"}
            </button>
          </div>
        </OrderDialog>
      )}
    </section>
  );
}
