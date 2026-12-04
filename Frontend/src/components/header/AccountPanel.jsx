import { Link } from "react-router-dom";
import OutlineIcon from "./OutlineIcon";
import { signOut } from "./signOut";
import { profilePath, orderHistoryPath } from "../../config/accountPaths";

const destinations = [
  { to: profilePath, icon: "account", label: "Trang cá nhân" },
  { to: orderHistoryPath, icon: "package", label: "Đơn hàng của tôi" },
  { to: "/wishlist", icon: "heart", label: "Sản phẩm yêu thích" },
];

export default function AccountPanel({ user, close }) {
  if (!user) {
    return (
      <div className="store-account-panel store-account-panel--guest">
        <p className="store-account-panel__welcome">Chào mừng đến LuzzShop!</p>
        <p>Đăng nhập để quản lý đơn hàng và lưu sản phẩm yêu thích.</p>
        <div className="store-account-panel__actions">
          <Link to="/login" onClick={close}>Đăng nhập</Link>
          <Link to="/register" onClick={close}>Tạo tài khoản</Link>
        </div>
      </div>
    );
  }

  const isAdmin = Number(user.role_id) === 1;
  const logout = () => {
    close();
    signOut();
  };

  return (
    <div className="store-account-panel">
      <div className="store-account-panel__identity">
        <span className="store-account-panel__avatar"><OutlineIcon name="account" /></span>
        <div>
          <strong>{user.full_name ? `Xin chào, ${user.full_name}` : "Xin chào!"}</strong>
          <small>{isAdmin ? "Quản trị viên" : "Tài khoản khách hàng"}</small>
        </div>
      </div>
      <ul className="store-account-panel__links">
        {destinations.map(({ to, icon, label }) => (
          <li key={label}><Link to={to} onClick={close}><OutlineIcon name={icon} />{label}</Link></li>
        ))}
      </ul>
      {isAdmin && <div className="store-account-panel__admin">
        <Link to="/admin" onClick={close}><OutlineIcon name="dashboard" />Trang quản trị</Link>
      </div>}
      <div className="store-account-panel__signout">
        <button type="button" onClick={logout}><OutlineIcon name="logout" />Đăng xuất</button>
      </div>
    </div>
  );
}
