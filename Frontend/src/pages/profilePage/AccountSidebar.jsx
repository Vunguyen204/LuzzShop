import { Link } from "react-router-dom";
import OutlineIcon from "../../components/header/OutlineIcon";
import { historyPath } from "../../api/recommendationHistoryApi";
import { profilePath, orderHistoryPath, changePasswordPath } from "../../config/accountPaths";
import { signOut } from "../../components/header/signOut";
import "./style.scss";

export default function AccountSidebar({ user, section }) {
  const customer = Number(user.role_id) === 2;
  const destinations = [
    [profilePath, "account", "Thông tin cá nhân", section === "personal"],
    [`${profilePath}?section=addresses`, "package", "Sổ địa chỉ", section === "addresses"],
    [changePasswordPath, "account", "Đổi mật khẩu", section === "password"],
    [orderHistoryPath, "package", "Đơn hàng của tôi", section === "orders"],
    ...(customer ? [[historyPath, "history", "Lịch sử tư vấn", section === "history"]] : []),
    ["/wishlist", "heart", "Sản phẩm yêu thích"],
  ];

  return (
    <aside className="profile-sidebar">
      <div className="profile-identity">
        <span><OutlineIcon name="account" /></span>
        <div>
          <strong>{user.full_name || user.name || "Tài khoản của tôi"}</strong>
          {customer && <small>Khách hàng</small>}
        </div>
      </div>
      <nav aria-label="Tài khoản">
        {destinations.map(([to, icon, label, active]) => (
          <Link key={to} to={to} aria-current={active ? "page" : undefined}><OutlineIcon name={icon} />{label}</Link>
        ))}
        <button type="button" onClick={signOut}><OutlineIcon name="logout" />Đăng xuất</button>
      </nav>
    </aside>
  );
}
