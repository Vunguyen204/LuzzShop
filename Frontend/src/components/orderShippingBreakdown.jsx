import { hasShippingBreakdown, shippingMoney } from "../pages/checkOutPage/shippingQuote";

export default function OrderShippingBreakdown({ order, money = shippingMoney }) {
  if (!hasShippingBreakdown(order)) return null;
  return <>
    <div><dt>Tạm tính</dt><dd>{money(order.subtotal)}</dd></div>
    {order.voucher_code && <div><dt>Mã voucher</dt><dd>{order.voucher_code}</dd></div>}
    {(order.voucher_code || Number(order.discount_amount) > 0) && <div>
      <dt>{order.voucher_code ? "Giảm giá voucher" : "Giảm giá"}</dt><dd>−{money(order.discount_amount)}</dd>
    </div>}
    <div><dt>Phí vận chuyển</dt><dd>{Number(order.shipping_fee) === 0 ? "Miễn phí" : money(order.shipping_fee)}</dd></div>
  </>;
}
