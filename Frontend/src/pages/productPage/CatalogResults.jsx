import { Link } from "react-router-dom";
import ProductCard from "../../components/productCard";
import OutlineIcon from "../../components/header/OutlineIcon";
import { catalogItemRange, pageLinks } from "./catalogLocation";

const edgeButtons = [
  { label: "Trang đầu", style: "first", target: () => 1 },
  { label: "Trang trước", style: "previous", target: (page) => page - 1 },
  { label: "Trang sau", style: "next", target: (page) => page + 1 },
  { label: "Trang cuối", style: "last", target: (_, last) => last },
];

function Pagination({ data, changePage }) {
  const { page, total_pages: totalPages } = data;
  const { start, end, total } = catalogItemRange(data);
  const renderEdge = ({ label, style, target }) => {
    const destination = target(page, totalPages);
    return (
      <button type="button" key={style} className={`catalog-pagination__${style}`} aria-label={label}
        disabled={destination === page || destination < 1 || destination > totalPages}
        onClick={() => changePage(destination)}>
        <OutlineIcon name="chevron" />
        {(style === "first" || style === "last") && <OutlineIcon name="chevron" />}
      </button>
    );
  };

  return (
    <div className="catalog-pagination">
      <p>Hiển thị {start}–{end} trong {total} sản phẩm</p>
      {totalPages > 1 && (
        <nav className="catalog-pagination__controls" aria-label="Phân trang sản phẩm">
          {edgeButtons.slice(0, 2).map(renderEdge)}
          <div className="catalog-pagination__pages">
            {pageLinks(page, totalPages).map((entry) =>
              typeof entry === "string" ? <span key={entry} aria-hidden="true">…</span> : (
                <button type="button" key={entry} aria-label={`Trang ${entry}`}
                  aria-current={entry === page ? "page" : undefined}
                  data-nearby={Math.abs(entry - page) <= 1 || undefined}
                  onClick={() => { if (entry !== page) changePage(entry); }}>
                  {entry}
                </button>
              ),
            )}
          </div>
          {edgeButtons.slice(2).map(renderEdge)}
        </nav>
      )}
    </div>
  );
}

function CatalogSkeleton() {
  return (
    <>
      <p className="catalog-visually-hidden" role="status">Đang tải sản phẩm…</p>
      <div className="product-list" aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => (
          <div className="catalog-skeleton" key={index}>
            <div className="catalog-skeleton__image" />
            <div className="catalog-skeleton__content"><span /><span /><span /><span /></div>
          </div>
        ))}
      </div>
    </>
  );
}

export default function CatalogResults({ current, retry, changePage, showToast, clear, filterCount }) {
  if (!current) return <CatalogSkeleton />;

  const { data, error } = current;
  if (error) return (
    <div className="catalog-state">
      <p role="alert">Không thể tải sản phẩm.</p>
      <button type="button" onClick={retry}>Thử lại</button>
    </div>
  );

  const lastPage = Math.max(1, data.total_pages);
  if (!data.items.length) return (
    <div className="catalog-state">
      <OutlineIcon name="search" />
      <p role="status">Không tìm thấy sản phẩm phù hợp</p>
      {data.page > lastPage ? (
        <button type="button" onClick={() => changePage(lastPage)}>{data.total_pages ? "Về trang cuối" : "Về trang đầu"}</button>
      ) : filterCount ? (
        <button type="button" onClick={clear}>Xóa bộ lọc</button>
      ) : (
        <Link to="/products">Xem tất cả sản phẩm</Link>
      )}
    </div>
  );

  return (
    <>
      <div className="product-list">
        {data.items.map((product) => <ProductCard key={product.product_id} product={product} showToast={showToast} />)}
      </div>
      <Pagination data={data} changePage={changePage} />
    </>
  );
}
