import { Link } from "react-router-dom";
import "./style.scss";

function PaddleFinderPromo() {
  return <section className="finder-promo"><div className="finder-promo__visual" aria-hidden="true"><span /><img src="/images/paddle-finder/sypik-triton-sparkline.webp" alt="" /></div><div className="finder-promo__content"><p>Chọn đúng ngay từ đầu</p><h2>Chưa biết bắt đầu với cây vợt nào?</h2><span>Trả lời 6 câu hỏi ngắn để tìm lựa chọn hợp với cách chơi và ngân sách của bạn.</span><Link to="/paddle-finder">Tìm vợt phù hợp <i className="fa-solid fa-arrow-right" /></Link></div><ul><li><i className="fa-regular fa-clock" /> 2 phút</li><li><i className="fa-solid fa-shield-halved" /> Thông số đã xác minh</li></ul></section>;
}
export default PaddleFinderPromo;
