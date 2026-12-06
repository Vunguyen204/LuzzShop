import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { orderHistoryPath } from "../../config/accountPaths";
import OrderShippingBreakdown from "../../components/orderShippingBreakdown";

export default function OrderSuccess({ order, customer }) {
  const heading = useRef(null);
  const [copyStatus, setCopyStatus] = useState("");
  useEffect(() => { heading.current?.focus(); }, []);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(order.orderId);
      setCopyStatus("Đã sao chép mã đơn hàng.");
    } catch {
      setCopyStatus("Không thể sao chép. Bạn có thể chọn và sao chép mã đơn hàng thủ công.");
    }
  };

  return (
    <section className="checkout-success" aria-labelledby="order-success-title">
      <span className="checkout-success__icon" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="16" cy="16" r="13" /><path d="m10 16 4 4 8-8" />
        </svg>
      </span>
      <h1 ref={heading} id="order-success-title" tabIndex={-1}>Đặt hàng thành công!</h1>
      <p>Cảm ơn bạn đã mua sắm tại LuzzShop.</p>
      <dl className="checkout-success__details">
        <div><dt>Mã đơn hàng</dt><dd>
          <strong>#{order.orderId}</strong>
          <button type="button" aria-label="Sao chép mã đơn hàng" onClick={copyCode}>Sao chép</button>
        </dd></div>
        <div><dt>Phương thức thanh toán</dt><dd>COD</dd></div>
        <OrderShippingBreakdown order={order.breakdown} />
        <div><dt>Thanh toán khi nhận hàng</dt><dd><strong>{order.totalAmount.toLocaleString("vi-VN")}đ</strong></dd></div>
      </dl>
      <p role="status" className="checkout-success__copy-status">{copyStatus}</p>
      <p className="checkout-success__notice">Vui lòng lưu mã đơn hàng để đối chiếu khi cần hỗ trợ.</p>
      <div className="checkout-success__actions">
        {customer && <Link to={orderHistoryPath}>Xem đơn hàng của tôi</Link>}
        <Link to="/products" className={customer ? "checkout-success__secondary" : undefined}>Tiếp tục mua sắm</Link>
      </div>
    </section>
  );
}
