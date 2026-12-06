import { useEffect, useRef, useState } from "react";
import http from "../../api/http";
import { Link } from "react-router-dom";
import Breadcrumb from "../../components/breadcrumb";
import OutlineIcon from "../../components/header/OutlineIcon";
import ProductImage from "../../components/productImage";
import OrderShippingBreakdown from "../../components/orderShippingBreakdown";
import { apiUrl } from "../../config/api";
import { addressFields, recipientFrom, useAddressBook } from "../../api/addressBook";
import { useStoreAccount } from "../../components/header/useStoreAccount";
import { cartKey, cartSummary, decodeCart } from "../cartPage/cartData";
import { shippingErrors } from "./shippingValidation";
import { freeShippingRemaining, shippingError, shippingMoney, voucherIncrease } from "./shippingQuote";
import { useShippingQuote } from "./useShippingQuote";
import { orderConfirmation } from "./orderConfirmation";
import OrderSuccess from "./OrderSuccess";
import "./style.scss";

const fields = [
  ...addressFields,
  ["note", "Ghi chú đơn hàng", "textarea", "off"],
];
function readCart() {
  try { return decodeCart(localStorage.getItem("cart")); } catch { return []; }
}

function CheckoutProgress({ complete = false }) {
  const steps = ["Giỏ hàng", "Thanh toán", "Hoàn tất"];
  return (
    <ol className="checkout-progress" aria-label="Tiến trình đặt hàng">
      {steps.map((label, index) => (
        <li key={label} aria-current={index === (complete ? 2 : 1) ? "step" : undefined}>
          <span>{index + 1}</span>{label}
        </li>
      ))}
    </ol>
  );
}

function OrderSummary({ items, quoteState, submitting, valid, domestic, error }) {
  const { quote, changedFrom, loading, error: quoteError, retry, accept } = quoteState;
  const remaining = quote ? freeShippingRemaining(quote) : 0;
  const increase = voucherIncrease(quote);
  return (
    <aside className="order-summary checkout-card" aria-labelledby="checkout-summary-heading">
      <h2 id="checkout-summary-heading">Tóm tắt đơn hàng</h2>
      {items.length > 0 && (
        <ul>
          {items.map((item) => (
            <li className="order-item" key={cartKey(item)}>
              <ProductImage src={item.image_url} alt="" loading="lazy" />
              <div>
                <h3>{item.product_name}</h3>
                {item.sku && <p>SKU {item.sku}</p>}
                {(item.color || item.size) && <p>{[item.color, item.size].filter(Boolean).join(" / ")}</p>}
                <p>Số lượng {item.quantity}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {quote && <>
        <dl>
          <OrderShippingBreakdown order={quote} />
          <div className="summary-total"><dt>Tổng thanh toán</dt><dd>{shippingMoney(quote.total_amount)}</dd></div>
        </dl>
        <p className="shipping-threshold">
          Miễn phí vận chuyển từ {shippingMoney(quote.free_shipping_threshold)}.
          {remaining > 0 && Number(quote.shipping_fee) > 0 && ` Mua thêm ${shippingMoney(remaining)} để được miễn phí.`}
        </p>
        {increase > 0 && <p className="checkout-quote-notice" role="status">
          Voucher làm đơn mất miễn phí vận chuyển. Tổng thanh toán tăng {shippingMoney(increase)} so với khi không dùng mã.
        </p>}
      </>}
      {loading && <p role="status">Đang cập nhật báo giá vận chuyển…</p>}
      {!quote && !loading && !quoteError && valid && <p role="status">
        {domestic ? "Hoàn tất thông tin giao hàng để xem báo giá." : "Xác nhận giao hàng tại Việt Nam để xem báo giá."}
      </p>}
      {quoteError && <div className="checkout-quote-notice">
        <p className="checkout-error" role="alert">{quoteError}</p>
        <button className="shipping-retry" type="button" onClick={retry}>Thử lại báo giá</button>
      </div>}
      {changedFrom != null && <div className="checkout-quote-notice">
        <p role="alert">Báo giá đã thay đổi. Vui lòng xác nhận lại trước khi đặt hàng.</p>
        {Number(changedFrom) !== Number(quote.total_amount) && <p>
          Tổng trước đó {shippingMoney(changedFrom)}. Tổng mới {shippingMoney(quote.total_amount)}.
        </p>}
        <button className="shipping-retry" type="button" onClick={accept}>Xác nhận báo giá mới</button>
      </div>}
      {!valid && <p className="checkout-error" role="status">Vui lòng kiểm tra lại giỏ hàng trước khi đặt hàng.</p>}
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <button className="checkout-submit" type="submit" form="checkout-form"
        disabled={!valid || submitting || !quote || changedFrom != null} aria-busy={submitting}>
        {submitting ? "Đang tạo đơn hàng…" : "Đặt hàng"}
      </button>
      <Link to="/cart" className="checkout-back">Quay lại giỏ hàng</Link>
    </aside>
  );
}

function Checkout({ user }) {
  const book = useAddressBook(Boolean(user));
  const [choice, setChoice] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  const [domestic, setDomestic] = useState(false);
  const [voucherDraft, setVoucherDraft] = useState("");
  const [voucherCode, setVoucherCode] = useState("");
  const customer = Number(user?.role_id) === 2;
  const [draft, setDraft] = useState(() => ({ ...recipientFrom(user), note: "" }));
  const [attempted, setAttempted] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [checkoutToken] = useState(() => globalThis.crypto.randomUUID());
  const pending = useRef(false);
  const [cartItems, setCartItems] = useState(readCart);
  useEffect(() => {
    const update = (event) => {
      if (event.type !== "storage" || event.key === "cart" || event.key === null) setCartItems(readCart());
    };
    window.addEventListener("storage", update);
    window.addEventListener("cartUpdated", update);
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener("cartUpdated", update);
    };
  }, []);
  const { valid: validCart } = cartSummary(cartItems);
  const valid = validCart && cartItems.length <= 50;
  const saved = choice === "manual" ? null : choice === null
    ? book.items.find((item) => item.is_default)
    : book.items.find((item) => item.address_id === choice);
  const missingChoice = typeof choice === "number" && !saved && !book.loading && !book.error;
  const shippingBlocked = choice !== "manual" && (book.loading || unavailable || missingChoice || (Boolean(choice) && book.error));
  const formData = saved ? { ...recipientFrom(saved), note: draft.note } : draft;
  const fieldErrors = shippingErrors(formData);
  const errors = attempted ? fieldErrors : {};
  const payload = {
    ...(saved ? { address_id: saved.address_id, note: draft.note } : formData),
    shipping_scope: "VN",
    ...(customer && voucherCode ? { voucher_code: voucherCode } : {}),
    items: cartItems.map(({ product_id, variant_id, quantity }) => ({ product_id, variant_id, quantity })),
  };
  const quoteInput = valid && !shippingBlocked && domestic && !Object.keys(fieldErrors).length
    ? JSON.stringify({ payload, recipient: saved ? formData : undefined }) : null;
  const quoteState = useShippingQuote(quoteInput);
  const { quote, changedFrom } = quoteState;

  function select(next) {
    setChoice(next);
    setUnavailable(false);
    setAttempted(false);
    setRequestError("");
  }

  const handleOrder = async (event) => {
    event.preventDefault();
    if (pending.current || completedOrder || !quote || changedFrom != null) return;
    setAttempted(true);
    setRequestError("");
    const [firstError] = Object.keys(fieldErrors);
    if (firstError) {
      event.currentTarget.elements.namedItem(firstError)?.focus();
      return;
    }
    pending.current = true;
    setSubmitting(true);
    const token = localStorage.getItem("token");
    try {
      const { data } = await http.post(apiUrl("/api/orders"), {
        ...payload, quote_fingerprint: quote.quote_fingerprint,
      }, { headers: { "X-Checkout-Token": checkoutToken } });
      if (localStorage.getItem("token") !== token) return;
      const confirmation = orderConfirmation(data);
      if (!confirmation) {
        setRequestError("Chưa nhận được xác nhận đơn hàng đầy đủ. Vui lòng thử lại.");
        return;
      }
      localStorage.removeItem("cart");
      window.dispatchEvent(new Event("cartUpdated"));
      setCompletedOrder(confirmation);
    } catch (error) {
      if (localStorage.getItem("token") !== token) return;
      const failure = shippingError(error);
      if (failure.quote) {
        quoteState.replace(failure.quote, quote.total_amount);
        return;
      }
      if (saved && failure.addressUnavailable) {
        setChoice(saved.address_id);
        setUnavailable(true);
        return;
      }
      const message = failure.message || "Đặt hàng thất bại. Vui lòng thử lại.";
      if (failure.refreshQuote) quoteState.reject(message);
      else setRequestError(message);
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  };

  if (completedOrder) {
    return (
      <div className="checkout-page checkout-page--active">
        <div className="checkout-heading checkout-heading--complete">
          <Breadcrumb items={[{ label: "Giỏ hàng" }, { label: "Thanh toán" }, { label: "Hoàn tất" }]} />
          <div className="checkout-shell"><CheckoutProgress complete /></div>
        </div>
        <div className="checkout-shell checkout-success-wrap">
          <OrderSuccess order={completedOrder} customer={Boolean(user)} />
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page checkout-page--active">
      <div className="checkout-heading">
        <Breadcrumb items={[{ to: "/cart", label: "Giỏ hàng" }, { label: "Thanh toán" }]} />
        <div className="checkout-shell"><h1>Thanh toán</h1><CheckoutProgress /></div>
      </div>
      <div className="checkout-container checkout-shell">
        <form id="checkout-form" className="checkout-form" noValidate onSubmit={handleOrder}>
          <fieldset disabled={submitting}>
            <section className="checkout-card" aria-labelledby="shipping-heading">
              <h2 id="shipping-heading">Thông tin giao hàng</h2>
              {!user && <p className="guest-checkout-note">Bạn có thể đặt hàng mà không cần tài khoản.</p>}
              {user && (
                <div className="shipping-options" role="group" aria-label="Thông tin người nhận">
                  {book.loading && <p role="status">Đang tải sổ địa chỉ…</p>}
                  {book.error && <p role="alert">Không thể tải sổ địa chỉ. Bạn vẫn có thể nhập tay.</p>}
                  {(unavailable || missingChoice) && <p className="checkout-error" role="alert">
                    Địa chỉ đã chọn không còn khả dụng. Hãy tải lại và chọn địa chỉ giao hàng.
                  </p>}
                  {(book.error || unavailable || missingChoice) &&
                    <button className="shipping-retry" type="button" onClick={book.refresh} disabled={book.loading}>Tải lại danh sách</button>}
                  {book.items.map((entry) => <label className="checkout-choice shipping-address-choice" key={entry.address_id}>
                    <input type="radio" name="shippingInfo" checked={!unavailable && saved?.address_id === entry.address_id}
                      onChange={() => select(entry.address_id)} />
                    <span><strong>{entry.full_name}{entry.is_default ? " · Mặc định" : ""}</strong>
                      <small>{entry.address}</small></span>
                  </label>)}
                  <label className="checkout-choice"><input type="radio" name="shippingInfo"
                    checked={choice === "manual" || (!saved && !shippingBlocked)} onChange={() => select("manual")} />
                    Nhập thông tin giao hàng cho đơn này</label>
                </div>
              )}
              <div className="shipping-fields">
                {fields.map(([name, label, type, autoComplete]) => {
                  const required = name !== "note";
                  const control = type === "textarea" ? "textarea" : "input";
                  const Control = control;
                  return (
                    <div className={`shipping-field shipping-field--${name}`} key={name}>
                      <label htmlFor={`shipping-${name}`}>{label}{required && <span aria-hidden="true"> *</span>}</label>
                      <Control id={`shipping-${name}`} name={name} type={control === "input" ? type : undefined}
                        required={required} autoComplete={autoComplete} value={formData[name]}
                        readOnly={required && (Boolean(saved) || shippingBlocked)} aria-invalid={Boolean(errors[name])}
                        aria-describedby={errors[name] ? `shipping-error-${name}` : undefined}
                        onBlur={() => setAttempted(true)}
                        onChange={(event) => {
                          setRequestError("");
                          if (required && user && choice === null) setChoice("manual");
                          setDraft({ ...draft, [name]: event.target.value });
                        }} />
                      {errors[name] && <p className="checkout-error" id={`shipping-error-${name}`}>{errors[name]}</p>}
                    </div>
                  );
                })}
              </div>
              <label className="checkout-choice checkout-domestic">
                <input type="checkbox" checked={domestic} onChange={(event) => {
                  setDomestic(event.target.checked);
                  setRequestError("");
                }} />
                Tôi xác nhận địa chỉ giao hàng tại Việt Nam
              </label>
            </section>
            {customer && <section className="checkout-card" aria-labelledby="checkout-voucher">
              <h2 id="checkout-voucher">Voucher</h2>
              <label htmlFor="voucher-code">Mã voucher</label>
              <div className="checkout-voucher-controls">
                <input id="voucher-code" name="voucher-code" autoComplete="off" maxLength={32} value={voucherDraft}
                  onChange={(event) => setVoucherDraft(event.target.value)}
                  onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
                <button type="button" className="shipping-retry"
                  disabled={!voucherDraft.trim() || voucherDraft.trim().toUpperCase() === voucherCode}
                  onClick={() => { setVoucherCode(voucherDraft.trim().toUpperCase()); setRequestError(""); }}>
                  Áp dụng
                </button>
                {voucherCode && <button type="button" className="shipping-retry" onClick={() => {
                  setVoucherCode(""); setVoucherDraft(""); setRequestError("");
                }}>Gỡ mã</button>}
              </div>
              {voucherCode && <p role="status">{quote?.voucher_code
                ? `Đã áp dụng ${quote.voucher_code} · giảm ${shippingMoney(quote.discount_amount)}`
                : `Mã đang chọn ${voucherCode}`}</p>}
              <small>Lượt dùng voucher không được hoàn khi hủy đơn.</small>
            </section>}
            <section className="checkout-card" aria-labelledby="payment-heading">
              <h2 id="payment-heading">Phương thức thanh toán</h2>
              <label className="checkout-choice checkout-cod">
                <input type="radio" name="payment" value="COD" defaultChecked />
                <OutlineIcon name="delivery" />
                <span><strong>Thanh toán khi nhận hàng</strong><small>Thanh toán cho nhân viên giao hàng khi nhận đơn.</small></span>
              </label>
            </section>
          </fieldset>
        </form>
        <OrderSummary items={cartItems} quoteState={quoteState} submitting={submitting} valid={valid}
          domestic={domestic} error={requestError} />
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  const user = useStoreAccount();
  return <Checkout key={user?.user_id ?? "guest"} user={user} />;
}
