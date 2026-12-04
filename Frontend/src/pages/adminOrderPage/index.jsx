import { memo, useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import OutlineIcon from "../../components/header/OutlineIcon";
import OrderDetailModal from "./OrderDetailModal";
import { orderListing, orderStatuses, orderTimestamp } from "./orderListing";
import { apiUrl } from "../../config/api";
import "./style.scss";

const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const numbers = new Intl.NumberFormat("vi-VN");
const dates = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
const emptyFilters = { search: "", status: "", sort: "newest" };

const AdminOrderPage = () => {
  const [orders, setOrders] = useState([]);
  const [detail, setDetail] = useState(null);
  const searchInput = useRef(null);

  const [filters, setFilters] = useState(emptyFilters);
  const [requestedPage, setRequestedPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchOrders = async (refresh = false) => {
    if (!refresh) setLoading(true);
    setError(false);
    try {
      const res = await axios.get(apiUrl("/api/orders"));
      setOrders(res.data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrders();
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  const listing = orderListing(orders, filters, requestedPage);
  const stats = [
    ["Tổng đơn hàng", "receipt", orders.length],
    ["Chờ xử lý", "history", orders.filter(({ status }) => status === "Pending").length],
    ["Đang giao", "delivery", orders.filter(({ status }) => status === "Shipping").length],
    ["Hoàn thành", "quality", orders.filter(({ status }) => status === "Completed").length],
  ];
  const changeFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setRequestedPage(1);
  };
  const resetFilters = () => { setFilters(emptyFilters); setRequestedPage(1); };

  return (
    <div className="admin-order-page">
      <header className="admin-order-page__heading">
        <h2>Quản lý đơn hàng</h2>
        <p>Theo dõi đơn hàng và tiến độ xử lý.</p>
      </header>

      <div className="admin-stats" aria-label="Thống kê toàn bộ đơn hàng">
        {stats.map(([label, icon, value]) => <div className="admin-stats__card" key={label}>
          <span className="admin-stats__label"><span><OutlineIcon name={icon} /></span>{label}</span>
          <p>{loading || error ? "—" : numbers.format(value)}</p>
        </div>)}
      </div>

      <div className="admin-order-filters" role="group" aria-label="Bộ lọc đơn hàng">
        <label><OutlineIcon name="search" /><input ref={searchInput} type="search" aria-label="Tìm theo mã đơn, tên khách hàng hoặc số điện thoại"
          placeholder="Tìm theo mã đơn, tên khách hàng, SĐT" value={filters.search}
          onChange={(event) => changeFilter("search", event.target.value)} /></label>
        <select aria-label="Lọc theo trạng thái" value={filters.status} onChange={(event) => changeFilter("status", event.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(orderStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select aria-label="Sắp xếp theo ngày đặt" value={filters.sort} onChange={(event) => changeFilter("sort", event.target.value)}>
          <option value="newest">Mới nhất trước</option>
          <option value="oldest">Cũ nhất trước</option>
        </select>
        <AdminButton variant="ghost" icon="fa-rotate-left" onClick={resetFilters}>Xóa bộ lọc</AdminButton>
      </div>

      <section className="admin-order-list" aria-label="Danh sách đơn hàng" aria-busy={loading}>
        {loading ? <p className="admin-loading-state" role="status">Đang tải danh sách đơn hàng…</p>
          : error ? <div className="admin-error-state">
            <p role="alert">Không thể tải danh sách đơn hàng.</p>
            <AdminButton icon="fa-rotate-right" onClick={() => fetchOrders()}>Thử lại</AdminButton>
          </div> : <>
            <p className="admin-order-list__count" role="status">{listing.total
              ? `Hiển thị ${numbers.format(listing.from)}–${numbers.format(listing.to)} trong ${numbers.format(listing.total)} đơn hàng`
              : "0 kết quả"}</p>
            {listing.total ? <div className="admin-table-wrap" role="region" aria-label="Bảng đơn hàng có thể cuộn" tabIndex={0}>
              <table className="admin-table">
                <thead><tr>
                  {["Mã đơn", "Khách hàng", "SĐT", "Tổng tiền", "Thanh toán", "Ngày đặt", "Trạng thái", "Thao tác"]
                    .map((label) => <th key={label} scope="col">{label}</th>)}
                </tr></thead>
                <tbody>{listing.items.map((order) => (
                  <tr key={order.order_id}>
                    <th scope="row">#DH{order.order_id}</th>
                    <td>{order.full_name}{order.user_id === null && <span className="admin-order-guest">Khách vãng lai</span>}</td>
                    <td>{order.phone}</td>
                    <td className="admin-order-list__price">{money.format(order.total_amount)}</td>
                    <td>{order.payment_method}</td>
                    <td>{orderTimestamp(order.order_date) === null ? "—" : <time dateTime={order.order_date}>{dates.format(new Date(order.order_date))}</time>}</td>
                    <td><span className={`admin-status admin-status--${order.status?.toLowerCase()}`}>{orderStatuses[order.status] ?? order.status}</span></td>
                    <td><AdminButton size="sm" icon="fa-eye" onClick={(event) => setDetail({ id: order.order_id, opener: event.currentTarget })}
                      aria-label={`Xem chi tiết đơn hàng ${order.order_id}`}>Chi tiết</AdminButton></td>
                  </tr>
                ))}</tbody>
              </table>
            </div> : <div className="admin-empty-state">
              <OutlineIcon name="receipt" />
              <h3>{orders.length ? "Không tìm thấy đơn hàng" : "Chưa có đơn hàng"}</h3>
              {orders.length > 0 && <AdminButton variant="ghost" onClick={resetFilters}>Xóa bộ lọc</AdminButton>}
            </div>}
            {listing.pages > 1 && <nav className="admin-order-list__pagination" aria-label="Phân trang đơn hàng">
              <AdminButton disabled={listing.page === 1} onClick={() => setRequestedPage(listing.page - 1)}>Trang trước</AdminButton>
              {Array.from({ length: listing.pages }, (_, index) => index + 1).map((page) => <AdminButton key={page}
                aria-label={`Trang ${page}`} aria-current={page === listing.page ? "page" : undefined}
                variant={page === listing.page ? "primary" : "secondary"} onClick={() => setRequestedPage(page)}>{page}</AdminButton>)}
              <AdminButton disabled={listing.page === listing.pages} onClick={() => setRequestedPage(listing.page + 1)}>Trang sau</AdminButton>
            </nav>}
          </>}
      </section>

      {detail && <OrderDetailModal {...detail} fallback={searchInput} onClose={() => setDetail(null)}
        onStatusSaved={(id, status) => setOrders((current) => current.map((order) =>
          order.order_id === id ? { ...order, status } : order
        ))} />}
    </div>
  );
};

export default memo(AdminOrderPage);
