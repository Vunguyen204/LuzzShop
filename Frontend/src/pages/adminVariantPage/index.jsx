import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import OutlineIcon from "../../components/header/OutlineIcon";
import ProductImage from "../../components/productImage";
import { apiUrl } from "../../config/api";
import VariantModal from "./VariantModal";
import { sizeLabel, variantImage } from "./variantValues";
import "./style.scss";

const numbers = new Intl.NumberFormat("vi-VN");

function VariantPage({ productId }) {
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState(null);
  const addButton = useRef(null);

  const load = useCallback(async (signal, refresh = false) => {
    if (!refresh) setLoading(true);
    setError("");
    try {
      const list = axios.get(apiUrl(`/api/product-variants/${productId}`), { signal });
      if (refresh) {
        const { data } = await list;
        setVariants(data);
      } else {
        const [item, rows] = await Promise.all([axios.get(apiUrl(`/api/products/admin/${productId}`), { signal }), list]);
        if (!signal?.aborted) {
          setProduct(item.data);
          setVariants(rows.data);
        }
      }
    } catch {
      if (!signal?.aborted) setError("Không thể tải thông tin biến thể. Vui lòng thử lại.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) load(controller.signal); });
    return () => controller.abort();
  }, [load]);

  const open = (event, mode, variant) => {
    setNotice("");
    setEditor({ mode, variant, opener: event.currentTarget });
  };
  const showStats = !loading && !error;
  const stats = [
    ["Biến thể", "package", variants.length],
    ["Tổng tồn kho", "chart", variants.reduce((sum, item) => sum + Number(item.stock || 0), 0)],
    ["Hết hàng", "bag", variants.filter(({ stock }) => Number(stock) <= 0).length],
  ];

  return (
    <div className="admin-variant-page">
      <header className="admin-variant-page__header">
        <div><h2>Quản lý biến thể</h2><p>Thiết lập màu sắc, kích thước, hình ảnh và tồn kho.</p></div>
        <div className="admin-variant-page__header-actions">
          <AdminButton icon="fa-arrow-left" onClick={() => navigate("/admin/products")}>Quay lại</AdminButton>
          <AdminButton ref={addButton} variant="primary" icon="fa-plus" disabled={!product}
            onClick={(event) => open(event, "add")}>Thêm biến thể</AdminButton>
        </div>
      </header>

      {product && <section className="admin-variant-product" aria-label="Sản phẩm đang quản lý">
        <div className="admin-variant-product__image">
          <ProductImage src={variantImage(product.image_url, product.brand_slug)} alt="" />
        </div>
        <div className="admin-variant-product__info">
          <h3>{product.product_name}</h3><p>{product.sku ? `SKU ${product.sku}` : "Chưa có mã SKU"}</p>
        </div>
        <dl className="admin-variant-product__stats">
          {stats.map(([label, icon, value]) => <div key={label}>
            <dt><OutlineIcon name={icon} />{label}</dt><dd>{showStats ? numbers.format(value) : "—"}</dd>
          </div>)}
        </dl>
      </section>}

      <section className="admin-variant-list" aria-labelledby="variant-list-title" aria-busy={loading}>
        <header><h3 id="variant-list-title">Danh sách biến thể</h3>
          {showStats && <span>{numbers.format(variants.length)} biến thể</span>}
        </header>
        {notice && <p className="variant-notice" role="status">{notice}</p>}
        {loading ? <p className="admin-loading-state" role="status">Đang tải danh sách biến thể…</p>
          : error ? <div className="admin-error-state"><p role="alert">{error}</p>
            <AdminButton icon="fa-rotate-right" onClick={() => load()}>Thử lại</AdminButton>
          </div> : !variants.length ? <div className="admin-empty-state">
            <OutlineIcon name="package" /><h4>Chưa có biến thể</h4>
            <AdminButton variant="primary" icon="fa-plus" onClick={(event) => open(event, "add")}>Thêm biến thể</AdminButton>
          </div> : (
            <div className="admin-table-wrap" role="region" aria-label="Bảng biến thể có thể cuộn" tabIndex={0}>
              <table className="admin-table">
                <thead><tr>{["ID", "Ảnh", "Màu sắc", "Kích thước", "Tồn kho", "Thao tác"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
                <tbody>{variants.map((variant) => (
                  <tr key={variant.variant_id}>
                    <td>{variant.variant_id}</td>
                    <td><ProductImage className="admin-table__image" src={variantImage(variant.image_url, product.brand_slug)} alt="" loading="lazy" /></td>
                    <th scope="row">{variant.color}</th>
                    <td>{sizeLabel(variant.size)}</td>
                    <td><span className={`variant-stock${Number(variant.stock) > 0 ? " variant-stock--available" : ""}`}>
                      {Number(variant.stock) > 0 ? `Còn ${numbers.format(variant.stock)}` : "Hết hàng"}
                    </span></td>
                    <td><div className="admin-actions">
                      <AdminButton size="sm" icon="fa-pen" onClick={(event) => open(event, "edit", variant)}
                        aria-label={`Sửa biến thể ${variant.color}, ${sizeLabel(variant.size)}`}>Sửa</AdminButton>
                      <AdminButton size="sm" variant="danger" icon="fa-trash-can" onClick={(event) => open(event, "delete", variant)}
                        aria-label={`Xóa biến thể ${variant.color}, ${sizeLabel(variant.size)}`}>Xóa</AdminButton>
                    </div></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
      </section>
      {editor && <VariantModal {...editor} product={product} productId={productId} fallbackFocus={addButton}
        onClose={() => setEditor(null)}
        onSaved={async () => {
          setNotice({ add: "Đã thêm biến thể.", edit: "Đã cập nhật biến thể.", delete: "Đã xóa biến thể." }[editor.mode]);
          await load(undefined, true);
        }} />}
    </div>
  );
}

export default function AdminVariantPage() {
  const { productId } = useParams();
  return <VariantPage key={productId} productId={productId} />;
}
