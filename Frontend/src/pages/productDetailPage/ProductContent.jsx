import { useState } from "react";
import { Link } from "react-router-dom";
import OutlineIcon from "../../components/header/OutlineIcon";
import Illustration from "../../components/paddleFinderPromo/Illustration";
import ProductDescription from "./ProductDescription";
import { technicalRows } from "./technicalRows";

const tabs = [
  ["description", "Mô tả sản phẩm"],
  ["specification", "Thông số kỹ thuật"],
];

function DetailTable({ title, rows }) {
  return (
    <table className="detail-facts">
      <caption>{title}</caption>
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

export default function ProductContent({ product, sku, variant }) {
  const [activeTab, setActiveTab] = useState("description");
  const isPaddle = product.category_slug === "vot-pickleball";
  const specs = isPaddle ? technicalRows(product.technical_specs ?? {}) : [];
  const generalRows = [
    ["Tên sản phẩm", product.product_name],
    ["Mã sản phẩm", sku],
    ["Thương hiệu", product.brand_name ?? "Chưa có dữ liệu"],
    ["Danh mục", product.category_name ?? "Chưa có dữ liệu"],
    ...(variant?.color ? [["Màu sắc", variant.color]] : []),
    ...(variant?.size ? [["Kích thước", variant.size]] : []),
  ];

  const onTabKeyDown = (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const target = event.key === "Home" ? tabs[0][0] : event.key === "End" ? tabs[1][0]
      : tabs.find(([id]) => id !== activeTab)[0];
    event.preventDefault();
    setActiveTab(target);
    event.currentTarget.querySelector(`#detail-tab-${target}`).focus();
  };

  return (
    <div className="product-content-wrap">
      <section className="product-tabs" aria-label="Nội dung sản phẩm">
        <div className="tab-header" role="tablist" aria-label="Nội dung sản phẩm" onKeyDown={onTabKeyDown}>
          {tabs.map(([id, label]) => (
            <button type="button" key={id} role="tab" id={`detail-tab-${id}`}
              aria-selected={activeTab === id} aria-controls={`detail-panel-${id}`}
              tabIndex={activeTab === id ? 0 : -1} onClick={() => setActiveTab(id)}>{label}</button>
          ))}
        </div>
        <div className="tab-content" role="tabpanel" id="detail-panel-description"
          aria-labelledby="detail-tab-description" tabIndex={0} hidden={activeTab !== "description"}>
          {activeTab === "description" && <ProductDescription description={product.description}
            image={variant?.image_url} fallbackImage={product.image_url} name={product.product_name} />}
        </div>
        <div className="tab-content" role="tabpanel" id="detail-panel-specification"
          aria-labelledby="detail-tab-specification" tabIndex={0} hidden={activeTab !== "specification"}>
          <DetailTable title="Thông tin chung" rows={generalRows} />
          {isPaddle && (specs.length ? <DetailTable title="Thông số chuyên môn" rows={specs} /> : (
            <section className="detail-technical-empty">
              <h2>Thông số chuyên môn</h2>
              <p className="detail-empty">Thông số chuyên môn của sản phẩm đang được cập nhật.</p>
            </section>
          ))}
        </div>
      </section>
      {isPaddle && (
        <section className="detail-finder" aria-labelledby="detail-finder-heading">
          <Illustration />
          <div>
            <h2 id="detail-finder-heading">Bạn chưa chắc cây vợt này phù hợp?</h2>
            <p>Tìm cây vợt phù hợp với trình độ, lối chơi và ngân sách của bạn chỉ với 6 câu hỏi.</p>
            <Link to="/paddle-finder">Tư vấn chọn vợt <OutlineIcon name="arrow" /></Link>
          </div>
        </section>
      )}
    </div>
  );
}
