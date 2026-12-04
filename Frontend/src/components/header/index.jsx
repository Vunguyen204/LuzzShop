import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { useWishlistCount } from "../../api/wishlistState";
import { apiUrl } from "../../config/api";
import { orderHistoryPath } from "../../config/accountPaths";
import { useStoreCategories } from "../../config/parentCategories";
import OutlineIcon from "./OutlineIcon";
import AccountPanel from "./AccountPanel";
import { categoryArt, categoryDestination, categoryPath, categoryTree, megaCategoryIcon, menuActive, menuPath, searchPath } from "./navigation.js";
import { useStoreAccount } from "./useStoreAccount.js";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./style.scss";

function subscribeWindow(events, notify) {
  events.forEach((event) => window.addEventListener(event, notify));
  return () => events.forEach((event) => window.removeEventListener(event, notify));
}

const subscribeCart = (notify) => subscribeWindow(["cartUpdated", "storage"], notify);

function cartQuantity() {
  try {
    const cart = JSON.parse(localStorage.getItem("cart"));
    if (!Array.isArray(cart)) return 0;
    return cart.reduce((sum, item) => {
      const quantity = Number(item?.quantity);
      return Number.isFinite(quantity) && quantity > 0 ? sum + quantity : sum;
    }, 0);
  } catch {
    return 0;
  }
}

function Logo() {
  return <Link to="/" className="store-header__logo" aria-label="LuzzShop — Trang chủ">
    <img src="/images/logo.svg" alt="LuzzShop" />
  </Link>;
}

function ActionLink({ to, label, icon, count }) {
  return <Link to={to} className="store-action" aria-label={count > 0 ? `${label}, ${count} sản phẩm` : label}>
    <span className="store-action__icon"><OutlineIcon name={icon} />
      {count > 0 && <span className="store-action__badge" aria-hidden="true">{count > 99 ? "99+" : count}</span>}
    </span>
    <span className="store-action__label">{label}</span>
  </Link>;
}

function CategoryLinks({ category, close }) {
  return <ul className="store-categories__children">
    {category.children.map((child) => <li key={child.category_id}>
      <Link to={categoryPath(child.slug)} onClick={close}>{child.category_name}</Link>
    </li>)}
  </ul>;
}

function MegaMenu({ categories, destination, close }) {
  return <div id="store-product-mega" className="store-mega">
    <div className="store-mega__grid">
      {categories.map((category) => (
        <div key={category.category_id} className="store-mega__category">
          <Link to={categoryDestination(category)} onClick={close}>
            <span className="store-mega__art">
              <OutlineIcon name={megaCategoryIcon(category.slug)} />
            </span>
            <span>{category.category_name}<OutlineIcon name="arrow" /></span>
          </Link>
          {category.children.length > 0 && <CategoryLinks category={category} close={close} />}
        </div>
      ))}
    </div>
    <Link className="store-mega__all" to={destination} onClick={close}>Khám phá tất cả sản phẩm <OutlineIcon name="arrow" /></Link>
  </div>;
}

function DesktopNav({ menus, categories, pathname, surface, mega, setOverlay, close, active }) {
  return <nav className="store-nav" aria-label="Điều hướng chính" onPointerLeave={() => {
    if (mega === "hover") close();
  }}>
    <ul className="store-nav__list">
      {menus.map((menu) => {
        const path = menuPath(menu.slug);
        const current = menuActive(menu.slug, pathname);
        const product = path === "/products";
        const currentMega = product && Boolean(mega);
        return <li key={menu.menu_id} className={current ? "is-active" : undefined}
          onPointerEnter={(event) => {
            if (event.pointerType !== "mouse") return;
            if (product && !mega) setOverlay("hover", surface);
            if (!product && mega === "hover") close();
          }}>
          {product ? <>
            <button type="button" className="store-nav__trigger" data-mega-trigger={surface}
              aria-current={current ? "page" : undefined} aria-expanded={currentMega}
              aria-controls={currentMega ? "store-product-mega" : undefined}
              onClick={() => mega === "pinned" ? close() : setOverlay("pinned", surface)}>
              {menu.menu_name}<OutlineIcon name="chevron" />
            </button>
            {currentMega && <MegaMenu categories={categories} destination={menu.slug} close={close} />}
          </> : <Link to={menu.slug} className={path === "/saleoff" ? "store-nav__sale" : path === "/paddle-finder" ? "store-nav__finder" : undefined}
            aria-current={current ? "page" : undefined}>
            {path === "/paddle-finder" && <OutlineIcon name="paddle" />}
            {menu.menu_name}
          </Link>}
        </li>;
      })}
    </ul>
    {!menus.length && active && <span role="status" className="store-nav__empty">Chưa có menu</span>}
  </nav>;
}

function MobileDrawer({ menus, categories, pathname, user, close, trigger }) {
  const dialog = useRef(null);
  const closeButton = useRef(null);
  useEffect(() => {
    const panel = dialog.current;
    const previousOverflow = document.body.style.overflow;
    panel.showModal();
    document.body.style.overflow = "hidden";
    closeButton.current.focus({ preventScroll: true });
    const desktop = window.matchMedia("(min-width: 1024px)");
    const dismissDesktop = (event) => { if (event.matches) close(); };
    desktop.addEventListener("change", dismissDesktop);
    return () => {
      desktop.removeEventListener("change", dismissDesktop);
      panel.close();
      document.body.style.overflow = previousOverflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [close, trigger]);

  return <dialog ref={dialog} className="store-drawer" aria-labelledby="store-drawer-title"
    onCancel={(event) => { event.preventDefault(); close(); }}
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="store-drawer__body">
      <div className="store-drawer__heading">
        <h2 id="store-drawer-title">Menu LuzzShop</h2>
        <button ref={closeButton} type="button" className="store-action" onClick={close} aria-label="Đóng menu"><OutlineIcon name="close" /></button>
      </div>
      <div className="store-drawer__account"><AccountPanel user={user} close={close} /></div>
      <nav aria-label="Điều hướng di động">
        {menus.map((menu) => {
          const current = menuActive(menu.slug, pathname);
          return menuPath(menu.slug) === "/products" ? <details key={menu.menu_id}>
            <summary className={current ? "is-active" : undefined}>{menu.menu_name}<OutlineIcon name="chevron" /></summary>
            <Link to={menu.slug} onClick={close}>Khám phá tất cả sản phẩm</Link>
            {categories.map((category) => <div key={category.category_id} className="store-drawer__category">
              <Link to={categoryDestination(category)} onClick={close}>
                <OutlineIcon name={categoryArt(category.category_name).icon} />{category.category_name}
              </Link>
              {category.children.length > 0 && <CategoryLinks category={category} close={close} />}
            </div>)}
          </details> : <Link key={menu.menu_id} to={menu.slug} aria-current={current ? "page" : undefined} onClick={close}>{menu.menu_name}</Link>;
        })}
      </nav>
    </div>
  </dialog>;
}

const Header = () => {
  const [menus, setMenus] = useState([]);
  const [keyword, setKeyword] = useState("");
  const [compact, setCompact] = useState(false);
  const [overlay, setOverlayState] = useState(null);
  const user = useStoreAccount();
  const cartCount = useSyncExternalStore(subscribeCart, cartQuantity);
  const wishlistCount = useWishlistCount();
  const categories = categoryTree(useStoreCategories());
  const location = useLocation();
  const navigate = useNavigate();
  const sentinel = useRef(null);
  const searchInput = useRef(null);
  const surface = compact ? "compact" : "full";
  const open = overlay?.location === location.key && overlay.surface === surface ? overlay.kind : null;
  const close = useCallback(() => setOverlayState(null), []);
  const setOverlay = (kind, owner = surface) => setOverlayState({ kind, surface: owner, location: location.key });

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      axios.get(apiUrl("/api/menus/active"), { signal: controller.signal })
        .then(({ data }) => { if (!controller.signal.aborted) setMenus(data); })
        .catch(() => undefined);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setCompact(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open || open === "drawer") return;
    const area = open === "account" ? ".store-account" : ".store-nav";
    const outside = (event) => { if (!event.target.closest?.(area)) close(); };
    const escape = (event) => {
      if (event.key !== "Escape") return;
      close();
      const selector = open === "account" ? ".store-account > button" : `[data-mega-trigger="${surface}"]`;
      document.querySelector(selector)?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, surface, close]);

  const drawer = (event) => {
    setOverlayState({ kind: "drawer", surface, location: location.key, trigger: event.currentTarget });
  };
  const submitSearch = (event) => {
    event.preventDefault();
    const destination = searchPath(keyword);
    if (destination) navigate(destination);
  };
  const focusSearch = () => {
    close();
    window.scrollTo({ top: 0, behavior: "instant" });
    searchInput.current.focus({ preventScroll: true });
  };
  const mega = open === "hover" || open === "pinned" ? open : null;
  const nav = (owner) => <DesktopNav menus={menus} categories={categories} pathname={location.pathname}
    surface={owner} mega={surface === owner ? mega : null} active={surface === owner} setOverlay={setOverlay} close={close} />;
  const wishlist = <ActionLink to="/wishlist" label="Yêu thích" icon="heart" count={wishlistCount} />;
  const cart = <ActionLink to="/cart" label="Giỏ hàng" icon="cart" count={cartCount} />;
  const hamburger = <button type="button" className="store-action store-hamburger" aria-label="Mở menu"
    aria-expanded={open === "drawer"} onClick={drawer}><OutlineIcon name="menu" /></button>;

  return <header className="header store-header">
    <div className="header-top">
      <div className="store-header__container store-header__topline">
        <span>LuzzShop — Đam mê Pickleball</span>
        <div>
          <Link to="/contactus">Trợ giúp</Link>
          <Link to={user ? orderHistoryPath : "/login"}>Theo dõi đơn hàng</Link>
        </div>
      </div>
    </div>

    <div className="store-header__container store-header__main">
      {hamburger}<Logo />
      <form className="store-search" role="search" onSubmit={submitSearch}>
        <input ref={searchInput} type="search" aria-label="Tìm kiếm sản phẩm" placeholder="Tìm kiếm vợt, giày, phụ kiện..."
          value={keyword} onChange={(event) => setKeyword(event.target.value)} />
        <button type="submit" aria-label="Tìm kiếm sản phẩm"><OutlineIcon name="search" /></button>
      </form>
      <div className="store-header__actions">
        {cart}{wishlist}
        <div className="store-account">
          <button type="button" className="store-action" aria-expanded={open === "account"} aria-controls="store-account-popover"
            onClick={() => open === "account" ? close() : setOverlay("account")}>
            <OutlineIcon name="account" /><span className="store-action__label">Tài khoản</span>
          </button>
          <div id="store-account-popover" className="store-account__links" hidden={open !== "account"}
            inert={open !== "account" || undefined}>
            <AccountPanel user={user} close={close} />
          </div>
        </div>
      </div>
    </div>

    <div className="store-header__navigation" inert={compact || undefined}>{nav("full")}</div>
    <span className="store-header__sentinel" ref={sentinel} aria-hidden="true" />

    {compact && <div className="store-header__compact">
      <div className="store-header__container store-header__compact-inner">
        {hamburger}<Logo />
        {nav("compact")}
        <button type="button" className="store-action store-compact-search" onClick={focusSearch} aria-label="Mở tìm kiếm"><OutlineIcon name="search" /></button>
        {cart}<span className="store-compact-wishlist">{wishlist}</span>
      </div>
    </div>}

    {open === "drawer" && <MobileDrawer menus={menus} categories={categories} pathname={location.pathname}
      user={user} close={close} trigger={overlay.trigger} />}
  </header>;
};

export default memo(Header);
