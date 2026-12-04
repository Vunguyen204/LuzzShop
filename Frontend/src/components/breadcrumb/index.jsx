import { Link, useLocation } from "react-router-dom";
import "./style.scss";

const breadcrumbMap = {
  products: "Sản phẩm",
  saleoff: "Sale off",
  category: "Danh mục",

  "vot-pickleball": "Vợt Pickleball",
  "giay-pickleball": "Giày Pickleball",
  "trang-phuc-pickleball": "Trang phục Pickleball",
  "quan": "Quần",
  "ao": "Áo",
  "phu-kien": "Phụ kiện",

  cart: "Giỏ hàng",
  checkout: "Thanh toán",
  profile: "Tài khoản",
  login: "Đăng nhập",
  register: "Đăng ký",
  news: "Tin tức",
  aboutus: "Giới thiệu",
  contactus: "Liên hệ",
};

function Breadcrumb({ productName, items }) {
  const location = useLocation();

  const pathnames = location.pathname.split("/").filter((item) => item);

  if (items) {
    return (
      <nav className="breadcrumb" aria-label="Đường dẫn trang">
        <div className="breadcrumb__container">
          <Link to="/">Trang chủ</Link>
          {items.map(({ to, label }) => (
            <span key={to ?? label}>
              <i className="fa fa-angle-right" aria-hidden="true" />
              {to ? <Link to={to}>{label}</Link> : <span aria-current="page">{label}</span>}
            </span>
          ))}
        </div>
      </nav>
    );
  }

  return (
    <div className="breadcrumb">
      <div className="breadcrumb__container">
        <Link to="/">Trang chủ</Link>

        {pathnames.map((value, index) => {
          const to = "/" + pathnames.slice(0, index + 1).join("/");

          const isLast = index === pathnames.length - 1;

          let label = breadcrumbMap[value] || value;

          // if (
          //   isLast &&
          //   productName &&
          //   /^\d+$/.test(value)
          // ) {
          //   label = productName;
          // }
          if (isLast && productName && pathnames[0] === "products") {
            label = productName;
          }

          return (
            <span key={to}>
              <i className="fa fa-angle-right"></i>

              <Link to={to}>{label}</Link>
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default Breadcrumb;
