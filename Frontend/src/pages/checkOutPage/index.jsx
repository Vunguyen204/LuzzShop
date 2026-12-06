import { useRef, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import Breadcrumb from "../../components/breadcrumb";
import OutlineIcon from "../../components/header/OutlineIcon";
import ProductImage from "../../components/productImage";
import { apiUrl } from "../../config/api";
import { addressFields, recipientFrom, useAddressBook } from "../../api/addressBook";
import { useStoreAccount } from "../../components/header/useStoreAccount";
import { cartKey, cartSummary, decodeCart } from "../cartPage/cartData";
import { shippingErrors } from "./shippingValidation";
import { orderConfirmation } from "./orderConfirmation";
import OrderSuccess from "./OrderSuccess";
import "./style.scss";

const fields = [
  ...addressFields,
  ["note", "Ghi chú đơn hàng", "textarea", "off"],
];
const money = (value) => Number.isFinite(value) ? `${value.toLocaleString()}đ` : "—";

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

function OrderSummary({ items, total, submitting, valid, shippingBlocked, error }) {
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
                <p>Số lượng {item.quantity} × {money(Number(item.price))}</p>
              </div>
              <strong>{money(Number(item.price) * Number(item.quantity))}</strong>
            </li>
          ))}
        </ul>
      )}
      <dl>
        <div><dt>Tạm tính</dt><dd>{money(total)}</dd></div>
        <div className="summary-total"><dt>Tổng thanh toán</dt><dd>{money(total)}</dd></div>
      </dl>
      {!valid && <p className="checkout-error" role="status">Vui lòng kiểm tra lại giỏ hàng trước khi đặt hàng.</p>}
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <button className="checkout-submit" type="submit" form="checkout-form" disabled={!valid || submitting || shippingBlocked} aria-busy={submitting}>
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
  const [draft, setDraft] = useState(() => ({ ...recipientFrom(user), note: "" }));
  const [attempted, setAttempted] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [checkoutToken] = useState(() => globalThis.crypto.randomUUID());
  const pending = useRef(false);
  const [cartItems] = useState(() => {
    try { return decodeCart(localStorage.getItem("cart")); } catch { return []; }
  });
  const { valid: validCart, total } = cartSummary(cartItems);
  const valid = validCart && cartItems.length <= 50;
  const saved = choice === "manual" ? null : choice === null
    ? book.items.find((item) => item.is_default)
    : book.items.find((item) => item.address_id === choice);
  const missingChoice = typeof choice === "number" && !saved && !book.loading && !book.error;
  const shippingBlocked = choice !== "manual" && (book.loading || unavailable || missingChoice || (Boolean(choice) && book.error));
  const formData = saved ? { ...recipientFrom(saved), note: draft.note } : draft;
  const errors = attempted ? shippingErrors(formData) : {};

  function select(next) {
    setChoice(next);
    setUnavailable(false);
    setAttempted(false);
    setRequestError("");
  }

  const handleOrder = async (event) => {
    event.preventDefault();
    if (pending.current || completedOrder || !valid || shippingBlocked) return;
    setAttempted(true);
    setRequestError("");
    const [firstError] = Object.keys(shippingErrors(formData));
    if (firstError) {
      event.currentTarget.elements.namedItem(firstError)?.focus();
      return;
    }
    pending.current = true;
    setSubmitting(true);
    const token = localStorage.getItem("token");
    try {
      const { data } = await axios.post(apiUrl("/api/orders"), {
        ...(saved ? { address_id: saved.address_id, note: draft.note } : formData), items: cartItems,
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
      if (saved && error.response?.status === 404) {
        setChoice(saved.address_id);
        setUnavailable(true);
        return;
      }
      setRequestError(error.response?.data?.message || "Đặt hàng thất bại. Vui lòng thử lại.");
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
                        onChange={(event) => {
                          if (required && user && choice === null) setChoice("manual");
                          setDraft({ ...draft, [name]: event.target.value });
                        }} />
                      {errors[name] && <p className="checkout-error" id={`shipping-error-${name}`}>{errors[name]}</p>}
                    </div>
                  );
                })}
              </div>
            </section>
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
        <OrderSummary items={cartItems} total={total} submitting={submitting} valid={valid}
          shippingBlocked={shippingBlocked} error={requestError} />
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  const user = useStoreAccount();
  return <Checkout key={user?.user_id ?? "guest"} user={user} />;
}
