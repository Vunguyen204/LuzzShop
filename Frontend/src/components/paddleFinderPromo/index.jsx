import { Link } from "react-router-dom";
import OutlineIcon from "../header/OutlineIcon";
import Illustration from "./Illustration";
import "./style.scss";

function PaddleFinderPromo() {
  return (
    <section className="finder-promo" aria-labelledby="finder-promo-heading">
      <div className="finder-promo__visual"><Illustration /></div>
      <div className="finder-promo__content">
        <p className="finder-promo__label">PADDLE FINDER</p>
        <h2 id="finder-promo-heading">Đâu là cây vợt phù hợp với bạn?</h2>
        <p className="finder-promo__description">
          Khám phá cây vợt phù hợp với trình độ, phong cách chơi và ngân sách của bạn chỉ qua 6 câu hỏi.
        </p>
        <ul className="finder-promo__details">
          <li><i className="fa-regular fa-clock" aria-hidden="true" /> Khoảng 2 phút</li>
          <li><OutlineIcon name="quality" /> Thông số đã xác minh</li>
        </ul>
        <Link to="/paddle-finder">Tìm vợt phù hợp <OutlineIcon name="arrow" /></Link>
      </div>
    </section>
  );
}
export default PaddleFinderPromo;
