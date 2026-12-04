import { Link } from "react-router-dom";
import { useStoreCategories } from "../../config/parentCategories";
import { categoryDestination, categoryTree } from "../header/navigation.js";
import OutlineIcon from "../header/OutlineIcon";
import { useStoreAccount } from "../header/useStoreAccount.js";
import { orderHistoryPath } from "../../config/accountPaths";
import { storeContact } from "../../config/storeContact";
import "./style.scss";

const support = [
  { icon: "quality", title: "Chất lượng", text: "Thông tin sản phẩm rõ ràng." },
  { icon: "delivery", title: "Giao hàng", text: "Thông tin vận chuyển." },
  { icon: "returns", title: "Đổi trả", text: "Chính sách mua hàng." },
  { icon: "support", title: "Tư vấn", text: "Hỗ trợ chọn vợt.", to: "/paddle-finder" },
];

function Footer({ showTrustBar }) {
  const categories = categoryTree(useStoreCategories());
  const user = useStoreAccount();
  return <>
    {showTrustBar && <section className="store-support" aria-label="Thông tin mua hàng">
      <ul>
        {support.map(({ icon, title, text, to }) => {
          const content = <><OutlineIcon name={icon} /><span><strong>{title}</strong><small>{text}</small></span></>;
          return <li key={icon}>{to ? <Link to={to}>{content}</Link> : <div>{content}</div>}</li>;
        })}
      </ul>
    </section>}
    <footer className="footer">
      <div className="footer__top">
        <div className="footer__column footer__brand">
          <Link to="/" aria-label="LuzzShop — Trang chủ"><img src="/images/logo-white.svg" alt="LuzzShop" /></Link>
          <p>Đồng hành cùng đam mê Pickleball của bạn.</p>
        </div>

        <div className="footer__column">
          <h2>Sản phẩm</h2>
          <ul>
            {categories.map((category) => <li key={category.category_id}>
              <Link to={categoryDestination(category)}>{category.category_name}</Link>
            </li>)}
            <li><Link to="/saleoff">Sale Off</Link></li>
          </ul>
        </div>

        <div className="footer__column">
          <h2>Hỗ trợ</h2>
          <ul>
            <li><Link to="/paddle-finder">Tư vấn chọn vợt</Link></li>
            <li><Link to={user ? orderHistoryPath : "/login"}>Theo dõi đơn hàng</Link></li>
            <li><Link to="/contactus">Liên hệ</Link></li>
          </ul>
        </div>

        <div className="footer__column">
          <h2>Liên hệ</h2>
          <address>
            <a href={storeContact.email.href}>{storeContact.email.label}</a>
            <a href={storeContact.phone.href}>Hotline: {storeContact.phone.label}</a>
            <span>Địa chỉ: {storeContact.address}</span>
          </address>
        </div>
      </div>

      <div className="footer__bottom">
        <p>© 2026 LuzzShop. All rights reserved.</p>
        <span><OutlineIcon name="delivery" /> Thanh toán khi nhận hàng (COD)</span>
      </div>
    </footer>
  </>;
}

export default Footer;
