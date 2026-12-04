import { Link } from "react-router-dom";
import OutlineIcon from "../components/header/OutlineIcon";
import "./auth.scss";

function AuthIllustration() {
  return (
    <svg viewBox="0 0 300 140" fill="none" aria-hidden="true" strokeWidth="2.5">
      <g transform="rotate(-26 110 69)" stroke="#a8dfbf">
        <rect x="80" y="12" width="60" height="75" rx="18" fill="#11634c" />
        <path d="M100 87v33a6 6 0 0 0 6 6h8a6 6 0 0 0 6-6V87m-20 12h20m-20 10h20" />
      </g>
      <g transform="rotate(26 180 69)" stroke="#e8f3ed">
        <rect x="150" y="12" width="60" height="75" rx="18" fill="#21785c" />
        <path d="M170 87v33a6 6 0 0 0 6 6h8a6 6 0 0 0 6-6V87m-20 12h20m-20 10h20" />
      </g>
      <circle cx="236" cy="102" r="18" fill="#a8dfbf" />
      <path d="M230 94h.1m11 1h.1m-16 8h.1m11 0h.1m9 2h.1m-13 7h.1"
        stroke="#064e3b" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

const benefits = [
  ["heart", "Lưu sản phẩm yêu thích"],
  ["package", "Quản lý đơn hàng dễ dàng"],
  ["paddle", "Lưu lịch sử tư vấn chọn vợt"],
];

export default function AuthLayout({ registration = false, children }) {
  return (
    <div className="auth-shell">
      <header className="auth-mini-header">
        <div className="store-header__container">
          <Link to="/" aria-label="LuzzShop — Trang chủ"><img src="/images/logo.svg" alt="LuzzShop" /></Link>
          <Link to="/" className="auth-home-link"><OutlineIcon name="arrow" />Quay về trang chủ</Link>
        </div>
      </header>
      <main className="auth-page">
        <div className="auth-layout">
          <aside className="auth-brand">
            <span className="auth-wordmark">LuzzShop</span>
            <h2>{registration ? "Bắt đầu hành trình Pickleball" : "Sẵn sàng cho mọi trận đấu"}</h2>
            {registration ? (
              <ul>{benefits.map(([icon, label]) => (
                <li key={icon}><OutlineIcon name={icon} />{label}</li>
              ))}</ul>
            ) : (
              <p>Khám phá sản phẩm và tìm cây vợt phù hợp cùng LuzzShop.</p>
            )}
            <div className="auth-art"><AuthIllustration /></div>
          </aside>
          <div className="auth-content">{children}</div>
        </div>
      </main>
      <footer className="auth-mini-footer">
        <div className="store-header__container">
          <span>© 2026 LuzzShop</span>
          <Link to="/contactus">Hỗ trợ</Link>
        </div>
      </footer>
    </div>
  );
}
