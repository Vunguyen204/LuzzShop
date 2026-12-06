import { useEffect, useRef, useState } from "react";
import { Link, matchPath, Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import OutlineIcon from "../../components/header/OutlineIcon";
import { signOut } from "../../components/header/signOut";
import { useStoreAccount } from "../../components/header/useStoreAccount";
import "./style.scss";

const overview = { to: "/admin", label: "Tổng quan", icon: "dashboard", end: true };
const navigation = [
  { label: "Tổng quan", items: [overview] },
  { label: "Sản phẩm", items: [
    { to: "/admin/products", label: "Sản phẩm", icon: "package" },
    { to: "/admin/inventory", label: "Tồn kho", icon: "package" },
    { to: "/admin/product-reviews", label: "Đánh giá sản phẩm", icon: "receipt" },
    { to: "/admin/categories", label: "Danh mục", icon: "category" },
    { to: "/admin/brands", label: "Thương hiệu", icon: "quality" },
  ] },
  { label: "Bán hàng", items: [
    { to: "/admin/orders", label: "Đơn hàng", icon: "receipt" },
    { to: "/admin/revenue", label: "Báo cáo doanh thu", icon: "chart" },
    { to: "/admin/shipping-policy", label: "Phí vận chuyển", icon: "delivery" },
    { to: "/admin/vouchers", label: "Voucher", icon: "receipt" },
    { to: "/admin/users", label: "Người dùng", icon: "account" },
  ] },
  { label: "Tư vấn chọn vợt", items: [
    { to: "/admin/paddle-specs", label: "Thông số vợt", icon: "paddle" },
    { to: "/admin/recommendation-analytics", label: "Thống kê tư vấn", icon: "chart" },
  ] },
  { label: "Cửa hàng", items: [{ to: "/admin/menus", label: "Menu", icon: "menu" }] },
];

const pages = [
  ["/admin/products/import", "Nhập hàng loạt"],
  ["/admin/products/:productId/variants", "Quản lý biến thể"],
  ["/admin/paddle-specs/:productId", "Chi tiết thông số vợt"],
];

function SidebarContent({ close, collapsed, closeButton }) {
  return <>
    <div className="admin-sidebar__logo">
      <Link to="/" aria-label="Về trang chủ LuzzShop" onClick={close}><img src="/images/logo-white.svg" alt="" /></Link>
      {closeButton}
    </div>
    <nav className="admin-sidebar__nav" aria-label="Điều hướng quản trị">
      {navigation.map(({ label, items }) => (
        <section key={label} aria-label={label}>
          <p className="admin-sidebar__label">{label}</p>
          <ul>
            {items.map(({ to, end, icon, label: name }) => (
              <li key={to}>
                <NavLink to={to} end={end} onClick={close} aria-label={name}>
                  <OutlineIcon name={icon} /><span>{name}</span>
                  {collapsed && <span className="admin-sidebar__tooltip" aria-hidden="true">{name}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
    <div className="admin-sidebar__bottom">
      <Link to="/" onClick={close} aria-label="Xem cửa hàng"><OutlineIcon name="external" /><span>Xem cửa hàng</span>
        {collapsed && <span className="admin-sidebar__tooltip" aria-hidden="true">Xem cửa hàng</span>}
      </Link>
    </div>
  </>;
}

function AdminShell({ user }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const drawer = useRef(null);
  const drawerTrigger = useRef(null);
  const drawerClose = useRef(null);
  const account = useRef(null);
  const accountTrigger = useRef(null);
  const { pathname } = useLocation();
  const current = navigation.flatMap(({ items }) => items)
    .find(({ to, end }) => matchPath({ path: to, end: Boolean(end) }, pathname)) ?? overview;
  const childTitle = pages.find(([path]) => matchPath(path, pathname))?.[1];
  const title = childTitle || current.label;
  const name = user.full_name || user.name || user.email || "Quản trị viên";
  const role = "Quản trị viên";

  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const closeOnDesktop = (event) => { if (!event.matches) drawer.current?.close(); };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!accountOpen) return;
    const outside = (event) => { if (!account.current?.contains(event.target)) setAccountOpen(false); };
    const escape = (event) => {
      if (event.key === "Escape") {
        setAccountOpen(false);
        accountTrigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [accountOpen]);

  const closeDrawer = () => drawer.current?.close();
  const openDrawer = () => {
    setAccountOpen(false);
    drawer.current?.showModal();
    drawerClose.current?.focus();
    setDrawerOpen(true);
  };

  return (
    <div className={`admin-page${collapsed ? " admin-page--collapsed" : ""}`}>
      <aside id="admin-sidebar" className="admin-sidebar admin-sidebar--desktop">
        <SidebarContent collapsed={collapsed} />
      </aside>
      <dialog ref={drawer} id="admin-drawer" className="admin-sidebar admin-sidebar--drawer" aria-label="Menu quản trị"
        onClose={() => { setDrawerOpen(false); drawerTrigger.current?.focus(); }}
        onClick={(event) => { if (event.target === event.currentTarget) closeDrawer(); }}>
        <div className="admin-sidebar__drawer-content">
          <SidebarContent close={closeDrawer} closeButton={
            <button ref={drawerClose} className="admin-shell-button" type="button" onClick={closeDrawer} aria-label="Đóng menu quản trị"><OutlineIcon name="close" /></button>
          } />
        </div>
      </dialog>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-topbar__left">
            <button type="button" ref={drawerTrigger} className="admin-shell-button admin-topbar__menu" onClick={openDrawer}
              aria-label="Mở menu quản trị" aria-controls="admin-drawer" aria-expanded={drawerOpen}><OutlineIcon name="menu" /></button>
            <button type="button" className="admin-shell-button admin-topbar__collapse" aria-controls="admin-sidebar"
              onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"} aria-expanded={!collapsed}>
              <OutlineIcon name={collapsed ? "panelOpen" : "panelClose"} />
            </button>
            <div className="admin-topbar__heading">
              <nav aria-label="Đường dẫn quản trị">
                {current === overview ? <span>Quản trị</span> : <Link to="/admin">Tổng quan</Link>}
                {childTitle && <><span aria-hidden="true">/</span><Link to={current.to}>{current.label}</Link></>}
              </nav>
              <h1>{title}</h1>
            </div>
          </div>
          <div className="admin-topbar__account" ref={account}>
            <button type="button" className="admin-topbar__account-trigger" ref={accountTrigger}
              onClick={() => setAccountOpen(!accountOpen)} aria-label={`Tài khoản ${name}`} aria-expanded={accountOpen} aria-controls="admin-account-panel">
              <span className="admin-topbar__avatar" aria-hidden="true">{name.trim().charAt(0).toLocaleUpperCase("vi") || "A"}</span>
              <span className="admin-topbar__identity"><strong>{name}</strong><small>{role}</small></span>
              <OutlineIcon name="chevron" />
            </button>
            {accountOpen && <div className="admin-topbar__account-panel" id="admin-account-panel">
              <strong>{name}</strong><small>{role}</small>
              <button type="button" onClick={signOut}><OutlineIcon name="logout" /> Đăng xuất</button>
            </div>}
          </div>
        </header>
        <main className="admin-main"><Outlet /></main>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const user = useStoreAccount();
  return Number(user?.role_id) === 1 ? <AdminShell user={user} /> : <Navigate to="/login" replace />;
}
