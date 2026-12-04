import ProductImage from "../../components/productImage";
import { memo, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import OutlineIcon from "../../components/header/OutlineIcon";
import { productPricing } from "../../config/productPricing";
import { emptyFilters, productListing } from "./productListing";
import ProductFormModal from "./ProductFormModal";
import { apiUrl } from "../../config/api";
import "./style.scss";

const numbers = new Intl.NumberFormat("vi-VN");
const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

const AdminProductPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [filterError, setFilterError] = useState(false);
  const [filters, setFilters] = useState(emptyFilters);
  const [requestedPage, setRequestedPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);

  const navigate = useNavigate();

  const [editor, setEditor] = useState(null);

  const fetchProducts = async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    setLoadError("");

    try {
      const res = await axios.get(apiUrl("/api/products/admin"));
      setProducts(res.data);
    } catch (error) {
      console.error("Không thể tải danh sách sản phẩm:", error);
      setLoadError("Không thể tải danh sách sản phẩm. Vui lòng thử lại.");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCategories = async () => {
    const res = await axios.get(apiUrl("/api/categories"));
    setCategories(res.data);
  };

  const fetchBrands = async () => {
    const res = await axios.get(apiUrl("/api/brands"));
    setBrands(res.data);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
      fetchCategories().catch(() => setFilterError(true));
      fetchBrands().catch(() => setFilterError(true));
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  const handleUpdateStatus = async (product) => {
    const newStatus = Number(product.status) === 1 ? 0 : 1;
    setUpdatingStatusId(product.product_id);
    setStatusMessage(null);

    try {
      await axios.patch(apiUrl(`/api/products/${product.product_id}/status`), { status: newStatus });
      setProducts((current) => current.map((item) =>
        item.product_id === product.product_id ? { ...item, status: newStatus } : item
      ));
      setStatusMessage({ text: "Đã cập nhật trạng thái bán." });
    } catch {
      setStatusMessage({ error: true, text: "Không thể cập nhật trạng thái bán. Hãy thử lại." });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const updateFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setRequestedPage(1);
    setStatusMessage(null);
  };

  const resetFilters = () => {
    setFilters(emptyFilters);
    setRequestedPage(1);
    setStatusMessage(null);
  };

  const listing = productListing(products, filters, requestedPage);
  const stats = [
    ["Tổng sản phẩm", "package", products.length],
    ["Hết hàng", "bag", products.filter((product) => Number(product.total_stock) <= 0).length],
    ["Đang giảm giá", "bookmark", products.filter((product) => productPricing(product).isSale).length],
  ];

  return (
    <div className="admin-product-page">
      <div className="admin-product-page__header">
        <div>
          <h2>Danh sách sản phẩm</h2>
          <p>Theo dõi thông tin, tồn kho và trạng thái kinh doanh.</p>
        </div>

        <div className="admin-product-page__actions">
            <AdminButton icon="fa-file-import" onClick={() => navigate("/admin/products/import")}>
              Nhập hàng loạt
            </AdminButton>
            <AdminButton variant="primary" icon="fa-plus" onClick={(event) => setEditor({ opener: event.currentTarget })}>
              Thêm sản phẩm
            </AdminButton>
        </div>
      </div>

      <div className="admin-stats" aria-label="Thống kê toàn bộ sản phẩm">
        {stats.map(([label, icon, value]) => (
          <div className="admin-stats__card" key={label}>
            <span className="admin-stats__label"><span className="admin-product-page__stat-icon"><OutlineIcon name={icon} /></span>{label}</span>
            <p>{isLoading || loadError ? "—" : numbers.format(value)}</p>
          </div>
        ))}
      </div>

      <div className="admin-product-page__toolbar" role="group" aria-label="Bộ lọc sản phẩm">
        <label className="admin-product-page__search">
          <span className="admin-visually-hidden">Tìm sản phẩm theo tên hoặc SKU</span>
          <OutlineIcon name="search" />
          <input type="search" placeholder="Tìm theo tên hoặc SKU" value={filters.search}
            onChange={(event) => updateFilter("search", event.target.value)} />
        </label>
        <select aria-label="Lọc theo danh mục" value={filters.category} onChange={(event) => updateFilter("category", event.target.value)}>
          <option value="">Tất cả danh mục</option>
          {categories.map(({ category_id, category_name }) => <option key={category_id} value={category_id}>{category_name}</option>)}
        </select>
        <select aria-label="Lọc theo thương hiệu" value={filters.brand} onChange={(event) => updateFilter("brand", event.target.value)}>
          <option value="">Tất cả thương hiệu</option>
          {brands.map(({ brand_id, brand_name }) => <option key={brand_id} value={brand_id}>{brand_name}</option>)}
        </select>
        <select aria-label="Lọc theo trạng thái bán" value={filters.status} onChange={(event) => updateFilter("status", event.target.value)}>
          <option value="">Tất cả trạng thái</option>
          <option value="1">Đang bán</option>
          <option value="0">Ngừng bán</option>
        </select>
        <select aria-label="Sắp xếp sản phẩm" value={filters.sort} onChange={(event) => updateFilter("sort", event.target.value)}>
          <option value="">Sắp xếp</option>
          <option value="price_asc">Giá tăng dần</option>
          <option value="price_desc">Giá giảm dần</option>
          <option value="stock_desc">Tồn kho nhiều nhất</option>
          <option value="stock_asc">Tồn kho ít nhất</option>
        </select>
        <AdminButton variant="ghost" icon="fa-rotate-left" onClick={resetFilters}>Xóa bộ lọc</AdminButton>
      </div>
      {filterError && <p className="admin-product-page__notice" role="alert">
        Không thể tải đầy đủ danh mục hoặc thương hiệu.{" "}
        <button type="button" onClick={async () => {
          setFilterError(false);
          const results = await Promise.allSettled([fetchCategories(), fetchBrands()]);
          setFilterError(results.some(({ status }) => status === "rejected"));
        }}>Thử lại bộ lọc</button>
      </p>}

      {editor && <ProductFormModal {...editor} categories={categories} brands={brands}
        onClose={() => setEditor(null)}
        onSaved={() => {
          setStatusMessage({ text: editor.product ? "Đã cập nhật sản phẩm." : "Đã thêm sản phẩm." });
          fetchProducts({ silent: true });
        }} />}

      {statusMessage && <p className="admin-product-page__notice" role={statusMessage.error ? "alert" : "status"}>{statusMessage.text}</p>}

      <section className="admin-product-page__listing" aria-label="Danh sách sản phẩm" aria-busy={isLoading}>
        {isLoading ? (
          <div className="admin-loading-state" role="status">Đang tải danh sách sản phẩm…</div>
        ) : loadError ? (
          <div className="admin-error-state">
            <p role="alert">{loadError}</p>
            <AdminButton variant="secondary" icon="fa-rotate-right" onClick={fetchProducts}>Thử lại</AdminButton>
          </div>
        ) : (
          <>
            <p className="admin-product-page__table-meta" role="status">
              {listing.total ? `Hiển thị ${numbers.format(listing.from)}–${numbers.format(listing.to)} trong ${numbers.format(listing.total)} sản phẩm` : "0 kết quả"}
            </p>
            {listing.total ? (
              <div className="admin-table-wrap" role="region" aria-label="Bảng sản phẩm có thể cuộn" tabIndex={0}>
                <table className="admin-table">
                  <thead>
                    <tr>{["ID", "Ảnh", "Tên sản phẩm", "Danh mục", "Thương hiệu", "Giá", "Tồn kho", "Trạng thái", "Thao tác"]
                      .map((label) => <th scope="col" key={label}>{label}</th>)}</tr>
                  </thead>
                  <tbody>
                    {listing.items.map((product) => {
                      const { price, oldPrice, isSale } = productPricing(product);
                      const active = Number(product.status) === 1;
                      const stock = Number(product.total_stock);
                      const action = active ? "Ngừng bán" : "Mở bán";
                      return (
                        <tr key={product.product_id}>
                          <td>{product.product_id}</td>
                          <td><ProductImage className="admin-table__image" src={product.image_url} alt="" loading="lazy" /></td>
                          <th scope="row">
                            {product.product_name}
                            {product.sku && <small>SKU {product.sku}</small>}
                          </th>
                          <td>{product.category_name || "—"}</td>
                          <td>{product.brand_name || "—"}</td>
                          <td className="admin-product-page__price">
                            <strong className={isSale ? "is-sale" : undefined}>{currency.format(price)}</strong>
                            {isSale && <del>{currency.format(oldPrice)}</del>}
                          </td>
                          <td><span className={`admin-product-page__stock${stock > 0 ? " is-available" : ""}`}>
                            {stock > 0 ? `Còn ${numbers.format(stock)}` : "Hết hàng"}
                          </span></td>
                          <td><span className={`admin-status admin-status--${active ? "active" : "inactive"}`}>{active ? "Đang bán" : "Ngừng bán"}</span></td>
                          <td>
                            <div className="admin-actions">
                              <AdminButton size="sm" icon="fa-pen" onClick={(event) => setEditor({ product, opener: event.currentTarget })} aria-label={`Sửa ${product.product_name}`}>Sửa</AdminButton>
                              <AdminButton size="sm" icon="fa-layer-group" onClick={() => navigate(`/admin/products/${product.product_id}/variants`)}
                                aria-label={`Quản lý biến thể của ${product.product_name}`}>Biến thể</AdminButton>
                              <AdminButton size="sm" variant={active ? "danger" : "primary"} icon={active ? "fa-ban" : "fa-rotate-left"}
                                onClick={() => handleUpdateStatus(product)} disabled={updatingStatusId !== null}
                                loading={updatingStatusId === product.product_id} aria-label={`${action} ${product.product_name}`}>{action}</AdminButton>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="admin-empty-state">
                <OutlineIcon name="search" />
                <h3>{products.length ? "Không tìm thấy sản phẩm" : "Chưa có sản phẩm"}</h3>
                {products.length > 0 && <AdminButton variant="ghost" onClick={resetFilters}>Xóa bộ lọc</AdminButton>}
              </div>
            )}
            {listing.pages > 1 && (
              <nav className="admin-product-page__pagination" aria-label="Phân trang danh sách sản phẩm">
                <AdminButton disabled={listing.page === 1} onClick={() => setRequestedPage(listing.page - 1)}>Trang trước</AdminButton>
                {Array.from({ length: listing.pages }, (_, index) => index + 1).map((page) => <AdminButton key={page}
                  aria-label={`Trang ${page}`} aria-current={page === listing.page ? "page" : undefined}
                  variant={page === listing.page ? "primary" : "secondary"}
                  onClick={() => setRequestedPage(page)}>{page}</AdminButton>)}
                <AdminButton disabled={listing.page === listing.pages} onClick={() => setRequestedPage(listing.page + 1)}>Trang sau</AdminButton>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export default memo(AdminProductPage);
