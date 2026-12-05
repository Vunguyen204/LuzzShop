import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import Breadcrumb from "../../components/breadcrumb";
import OutlineIcon from "../../components/header/OutlineIcon";
import ProductImage from "../../components/productImage";
import Toast from "../../components/toast";
import { apiUrl } from "../../config/api";
import { productPricing } from "../../config/productPricing";
import { cartKey, cartQuantityIssue, cartSummary, decodeCart } from "./cartData";
import "./style.scss";

const currency = (amount) => Number.isFinite(amount) ? `${amount.toLocaleString()}đ` : "—";

function readCart() {
  try {
    return { items: decodeCart(localStorage.getItem("cart")), error: false };
  } catch {
    return { items: [], error: true };
  }
}

function CartLine({ item, opening, updating, openProduct, changeQuantity, confirmRemoval }) {
  const [quantityDraft, setQuantityDraft] = useState(null);
  const { price, oldPrice, isSale } = productPricing(item);
  const validPrice = item.price != null && String(item.price).trim() !== "" && Number.isFinite(price) && price >= 0;
  const variant = [item.color, item.size].filter(Boolean).join(" / ");
  const quantity = Number(item.quantity);
  const stock = Number(item.stock);
  const unavailable = !Number.isSafeInteger(stock) || stock <= 0;
  const name = item.product_name || "Sản phẩm";
  const stockMessage = item.stock == null ? "Chưa có thông tin tồn kho"
    : unavailable ? "Hết hàng" : quantity > stock ? `Chỉ còn ${stock} sản phẩm` : null;
  return (
    <li className="cart-line">
      <div className="cart-line__product">
        <button type="button" className="cart-line__image" aria-label={`Xem ${name}`}
          disabled={opening} aria-busy={opening} onClick={openProduct}>
          <ProductImage src={item.image_url} alt="" loading="lazy" />
        </button>
        <div>
          <button type="button" className="cart-line__title" disabled={opening}
            aria-busy={opening} onClick={openProduct}>{name}</button>
          {variant && <p className="cart-line__variant">{variant}</p>}
          <p className="cart-line__unit">
            <span className={isSale && validPrice ? "is-sale" : ""}>{validPrice ? currency(price) : "—"}</span>
            {isSale && validPrice && <del>{currency(oldPrice)}</del>}
          </p>
          {opening && <p role="status" className="cart-line__variant">Đang mở sản phẩm…</p>}
        </div>
      </div>
      <div className="cart-line__quantity">
        <div className="cart-quantity" role="group" aria-busy={updating} aria-label={`Số lượng ${name}${variant ? `, ${variant}` : ""}`}>
          <button type="button" aria-label="Giảm số lượng"
            onClick={() => changeQuantity(quantity - 1)} disabled={updating || unavailable || quantity <= 1}>−</button>
          <input type="number" inputMode="numeric" min="1" step="1" max={unavailable ? undefined : stock}
            aria-label="Số lượng" value={quantityDraft ?? (Number.isFinite(quantity) ? quantity : "")}
            readOnly={updating} disabled={unavailable}
            onChange={(event) => setQuantityDraft(event.target.value)}
            onBlur={() => {
              if (quantityDraft !== null) changeQuantity(quantityDraft);
              setQuantityDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }} />
          <button type="button" aria-label="Tăng số lượng"
            onClick={() => changeQuantity(quantity + 1)} disabled={updating || unavailable || quantity >= stock}>+</button>
        </div>
        {stockMessage && <p className="cart-line__stock">{stockMessage}</p>}
      </div>
      <p className="cart-line__total">
        <span>Thành tiền</span><strong>{validPrice ? currency(price * quantity) : "—"}</strong>
      </p>
      <button type="button" className="cart-line__remove" aria-label={`Xóa ${name}`} onClick={confirmRemoval}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
          strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
      </button>
    </li>
  );
}

function CartPage() {
  const [cart, setCart] = useState(readCart);
  const [toast, setToast] = useState(null);
  const [openingKey, setOpeningKey] = useState(null);
  const [removal, setRemoval] = useState(null);
  const [removalError, setRemovalError] = useState(false);
  const pendingProduct = useRef(null);
  const pendingQuantities = useRef(new Map());
  const [updatingKeys, setUpdatingKeys] = useState([]);
  const toastTimer = useRef(null);
  const dialog = useRef(null);
  const removalTrigger = useRef(null);
  const heading = useRef(null);
  const navigate = useNavigate();
  const summary = cartSummary(cart.items);

  useEffect(() => {
    const requests = pendingQuantities.current;
    const reload = () => setCart(readCart());
    const onStorage = (event) => {
      if (event.key === "cart" || event.key === null) reload();
    };
    window.addEventListener("cartUpdated", reload);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("cartUpdated", reload);
      window.removeEventListener("storage", onStorage);
      pendingProduct.current?.abort();
      requests.forEach((controller) => controller.abort());
      requests.clear();
      clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!removal) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [removal]);

  const notify = (message, type) => {
    clearTimeout(toastTimer.current);
    setToast({ message, type });
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  };

  const writeCart = (change) => {
    try {
      const latest = decodeCart(localStorage.getItem("cart"));
      const next = change(latest);
      if (!next) return false;
      localStorage.setItem("cart", JSON.stringify(next));
      window.dispatchEvent(new Event("cartUpdated"));
      return true;
    } catch {
      notify("Không thể cập nhật giỏ hàng. Vui lòng thử lại.", "error");
      return false;
    }
  };

  const changeQuantity = async (item, value) => {
    const key = cartKey(item);
    const quantity = Number(value);
    if (pendingQuantities.current.has(key) || !Number.isSafeInteger(quantity) ||
        quantity < 1 || quantity === Number(item.quantity)) return;

    const controller = new AbortController();
    pendingQuantities.current.set(key, controller);
    setUpdatingKeys((keys) => [...keys, key]);
    try {
      const { data } = await axios.get(apiUrl(`/api/products/${encodeURIComponent(item.product_id)}`), {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const variant = data.variants?.find((row) => Number(row.variant_id) === Number(item.variant_id));
      const stock = Number(variant?.stock ?? 0);
      const issue = cartQuantityIssue({ stock }, quantity);
      if (!variant || issue === "stock") {
        notify("Sản phẩm hoặc biến thể này không còn khả dụng.", "error");
        return;
      }
      if (issue) {
        notify(`Chỉ còn ${stock} sản phẩm trong kho`, "warning");
        return;
      }
      writeCart((items) => {
        const current = items.find((row) => cartKey(row) === key);
        if (!current || Number(current.quantity) !== Number(item.quantity)) return null;
        return items.map((row) => row === current ? { ...row, quantity, stock } : row);
      });
    } catch (error) {
      if (!controller.signal.aborted) notify(error.response?.status === 404
        ? "Sản phẩm này không còn khả dụng." : "Không thể cập nhật giỏ hàng. Vui lòng thử lại.", "error");
    } finally {
      if (!controller.signal.aborted) {
        pendingQuantities.current.delete(key);
        setUpdatingKeys((keys) => keys.filter((entry) => entry !== key));
      }
    }
  };

  const confirmRemoval = (item, trigger) => {
    removalTrigger.current = trigger;
    setRemovalError(false);
    setRemoval(item);
    dialog.current.showModal();
  };

  const removeItem = () => {
    const changed = writeCart((items) => items.filter((item) => cartKey(item) !== cartKey(removal)));
    if (!changed) {
      setRemovalError(true);
      return;
    }
    removalTrigger.current = null;
    dialog.current.close();
    heading.current?.focus({ preventScroll: true });
    notify("Đã xóa sản phẩm khỏi giỏ hàng", "success");
  };

  const openProduct = async (item) => {
    if (pendingProduct.current) return;
    const id = Number(item.product_id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      notify("Không thể mở chi tiết sản phẩm này.", "error");
      return;
    }
    const controller = new AbortController();
    pendingProduct.current = controller;
    setOpeningKey(cartKey(item));
    try {
      const { data } = await axios.get(apiUrl(`/api/products/${id}`), { signal: controller.signal });
      if (typeof data?.slug !== "string" || !data.slug.trim()) throw new Error("Missing product slug");
      navigate(`/products/${encodeURIComponent(data.slug)}`);
    } catch {
      if (!controller.signal.aborted) notify("Không thể mở chi tiết sản phẩm này.", "error");
    } finally {
      pendingProduct.current = null;
      if (!controller.signal.aborted) setOpeningKey(null);
    }
  };

  const checkout = () => {
    const latest = readCart();
    if (!latest.error && cartSummary(latest.items).valid) navigate("/checkout");
    else setCart(latest);
  };

  return (
    <div className="cart-page" data-purchase-page>
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
      <div className="cart-heading">
        <Breadcrumb items={[{ label: "Giỏ hàng" }]} />
        <div className="cart-shell">
          <h1 ref={heading} tabIndex={-1}>Giỏ hàng của bạn</h1>
          {!cart.error && <p>{summary.count} sản phẩm</p>}
        </div>
      </div>

      <div className="cart-container cart-shell">
        {cart.error ? (
          <section className="empty-cart">
            <h2 role="alert">Không thể tải giỏ hàng</h2>
            <button type="button" className="cart-primary" onClick={() => setCart(readCart())}>Thử lại</button>
          </section>
        ) : cart.items.length === 0 ? (
          <section className="empty-cart">
            <div className="empty-cart__icon"><OutlineIcon name="cart" /></div>
            <h2>Giỏ hàng của bạn đang trống</h2>
            <p>Khám phá các sản phẩm và thêm món bạn muốn mua vào giỏ.</p>
            <Link to="/products" className="cart-primary">Khám phá sản phẩm</Link>
          </section>
        ) : (
          <div className="cart-layout">
            <section className="cart-list" aria-labelledby="cart-list-heading">
              <h2 id="cart-list-heading">Sản phẩm trong giỏ</h2>
              <ul>
                {cart.items.map((item) => {
                  const key = cartKey(item);
                  return <CartLine key={key} item={item} opening={openingKey === key}
                    updating={updatingKeys.includes(key)}
                    openProduct={() => openProduct(item)} changeQuantity={(value) => changeQuantity(item, value)}
                    confirmRemoval={(event) => confirmRemoval(item, event.currentTarget)} />;
                })}
              </ul>
              <Link to="/products" className="cart-continue">Tiếp tục mua sắm</Link>
            </section>

            <aside className="cart-summary" aria-labelledby="cart-summary-heading">
              <h2 id="cart-summary-heading">Tóm tắt đơn hàng</h2>
              <dl aria-live="polite">
                <div><dt>Tạm tính</dt><dd>{currency(summary.total)}</dd></div>
                {summary.savings > 0 && (
                  <div className="cart-summary__savings"><dt>Tiết kiệm từ giá giảm</dt><dd>{currency(summary.savings)}</dd></div>
                )}
                <div className="cart-summary__total"><dt>Tổng tiền hàng</dt><dd>{currency(summary.total)}</dd></div>
              </dl>
              {!summary.valid && <p className="cart-summary__error" role="status">Kiểm tra lại sản phẩm và số lượng trong giỏ trước khi thanh toán.</p>}
              <button type="button" className="cart-primary" disabled={!summary.valid} onClick={checkout}>Tiến hành thanh toán</button>
            </aside>
          </div>
        )}
      </div>

      <dialog className="cart-dialog" ref={dialog} aria-labelledby="cart-remove-heading" onClose={() => {
        setRemoval(null);
        removalTrigger.current?.focus({ preventScroll: true });
        removalTrigger.current = null;
      }}>
        <h2 id="cart-remove-heading">Xóa sản phẩm khỏi giỏ?</h2>
        <p>{removal?.product_name || "Sản phẩm"}</p>
        {removalError && <p role="alert">Không thể xóa sản phẩm. Vui lòng thử lại.</p>}
        <div>
          <button type="button" onClick={() => dialog.current.close()}>Giữ sản phẩm</button>
          <button type="button" className="cart-dialog__confirm" onClick={removeItem}>Xóa sản phẩm</button>
        </div>
      </dialog>
    </div>
  );
}

export default CartPage;
