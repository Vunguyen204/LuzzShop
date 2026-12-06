import { useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import OutlineIcon from "../../components/header/OutlineIcon";
import { useStoreAccount } from "../../components/header/useStoreAccount";
import { apiUrl } from "../../config/api";
import UserModal from "./UserModal";
import LockAccountModal from "./LockAccountModal";
import { roleKind, roleLabel, userListing } from "./userListing";
import "./style.scss";

const dates = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short" });

export default function AdminUserPage() {
  const account = useStoreAccount();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState(null);
  const [lockEditor, setLockEditor] = useState(null);
  const searchInput = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(async () => {
      if (controller.signal.aborted) return;
      try {
        const [users, roles] = await Promise.all(["/api/users", "/api/users/roles"].map((path) => axios.get(apiUrl(path), { signal: controller.signal })));
        if (!controller.signal.aborted) setData({ users: users.data, roles: roles.data });
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    });
    return () => controller.abort();
  }, [attempt]);

  const users = data?.users ?? [];
  const roles = data?.roles ?? [];
  const admins = users.filter((user) => roleKind(user, roles) === "admin").length;
  const customers = users.filter((user) => roleKind(user, roles) === "customer").length;
  const listing = userListing(users, search, role, page);
  const reset = () => { setSearch(""); setRole(""); setPage(1); };
  const protectedUser = (user) => String(user.user_id) === String(account?.user_id) ||
    (roleKind(user, roles) === "admin" && admins <= 1);
  const open = (event, user, deleting = false) => setEditor({ user, deleting, opener: event.currentTarget });

  return <div className="admin-user-page">
    <header className="admin-user-page__heading"><h2>Quản lý người dùng</h2><p>Quản lý thông tin tài khoản và quyền truy cập.</p></header>
    <div className="admin-stats" aria-label="Thống kê toàn bộ người dùng">
      {[["Tổng người dùng", "account", users.length], ["Quản trị viên", "quality", admins], ["Khách hàng", "bag", customers]].map(([label, icon, value]) =>
        <div className="admin-stats__card" key={label}><span className="admin-stats__label"><span><OutlineIcon name={icon} /></span>{label}</span>
          <p>{data ? value.toLocaleString("vi-VN") : "—"}</p></div>)}
    </div>
    <div className="admin-user-filters" role="group" aria-label="Bộ lọc người dùng">
      <label><OutlineIcon name="search" /><input ref={searchInput} type="search" aria-label="Tìm theo họ tên, email hoặc số điện thoại"
        placeholder="Tìm theo họ tên, email hoặc SĐT" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
      <select aria-label="Lọc theo vai trò" value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }}>
        <option value="">Tất cả vai trò</option>
        {roles.map((item) => <option key={item.role_id} value={item.role_id}>{roleLabel(item, roles)}</option>)}
      </select>
      <AdminButton variant="ghost" icon="fa-rotate-left" onClick={reset}>Xóa bộ lọc</AdminButton>
    </div>
    <section className="admin-user-list" aria-label="Danh sách người dùng" aria-busy={!data && !error}>
      {error ? <div className="admin-error-state"><p role="alert">Không thể tải danh sách người dùng hoặc vai trò.</p>
        <AdminButton icon="fa-rotate-right" onClick={() => { setError(false); setAttempt((value) => value + 1); }}>Thử lại</AdminButton></div>
        : !data ? <p className="admin-loading-state" role="status">Đang tải danh sách người dùng…</p> : <>
          <p className="admin-user-list__count" role="status">{listing.total ? `Hiển thị ${listing.from}–${listing.to} trong ${listing.total} người dùng` : "0 kết quả"}</p>
          {listing.total ? <div className="admin-table-wrap" role="region" aria-label="Bảng người dùng có thể cuộn" tabIndex={0}>
            <table className="admin-table">
              <thead><tr>{["ID", "Người dùng", "Số điện thoại", "Địa chỉ", "Ngày tạo", "Vai trò", "Trạng thái", "Thao tác"]
                .map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
              <tbody>{listing.rows.map((user) => (
                <tr key={user.user_id}><td>{user.user_id}</td>
                  <th scope="row"><div className="admin-user-identity">
                    <span className="admin-user-avatar" aria-hidden="true">{(user.full_name || user.email || "?").trim().charAt(0).toLocaleUpperCase("vi")}</span>
                    <span><strong>{user.full_name || "—"}</strong><small>{user.email}</small></span>
                  </div></th>
                  <td>{user.phone || "—"}</td><td>{user.address || "—"}</td>
                  <td>{user.created_at && Number.isFinite(Date.parse(user.created_at)) ? dates.format(new Date(user.created_at)) : "—"}</td>
                  <td><span className={`admin-role-badge admin-role-badge--${roleKind(user, roles)}`}>{roleLabel(user, roles)}</span></td>
                  <td><span className={`admin-role-badge admin-role-badge--${user.is_locked ? "unknown" : "customer"}`}>
                    {user.is_locked ? "Bị khóa" : "Hoạt động"}</span></td>
                  <td><div className="admin-actions">
                    <AdminButton size="sm" icon="fa-pen" onClick={(event) => open(event, user)} aria-label={`Sửa người dùng ${user.full_name || user.email}`}>Sửa</AdminButton>
                    {!protectedUser(user) && <AdminButton size="sm" variant="danger" icon="fa-trash-can" onClick={(event) => open(event, user, true)}
                      aria-label={`Xóa người dùng ${user.full_name || user.email}`}>Xóa</AdminButton>}
                    {roleKind(user, roles) === "customer" && !protectedUser(user) &&
                      <AdminButton size="sm" onClick={(event) => setLockEditor({ user, opener: event.currentTarget })}>
                        {user.is_locked ? "Mở khóa" : "Khóa"}
                      </AdminButton>}
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div> : <div className="admin-empty-state"><OutlineIcon name="account" /><h3>{users.length ? "Không tìm thấy người dùng" : "Chưa có người dùng"}</h3>
            {users.length > 0 && <AdminButton variant="ghost" onClick={reset}>Xóa bộ lọc</AdminButton>}</div>}
          {listing.pages > 1 && <nav className="admin-user-list__pagination" aria-label="Phân trang người dùng">
            <AdminButton disabled={listing.page === 1} onClick={() => setPage(listing.page - 1)}>Trang trước</AdminButton>
            {Array.from({ length: listing.pages }, (_, index) => index + 1).map((number) => <AdminButton key={number}
              aria-label={`Trang ${number}`} aria-current={number === listing.page ? "page" : undefined}
              variant={number === listing.page ? "primary" : "secondary"} onClick={() => setPage(number)}>{number}</AdminButton>)}
            <AdminButton disabled={listing.page === listing.pages} onClick={() => setPage(listing.page + 1)}>Trang sau</AdminButton>
          </nav>}
        </>}
    </section>
    {editor && <UserModal {...editor} roles={roles} protectedAccount={protectedUser(users.find((user) => user.user_id === editor.user.user_id) ?? editor.user)}
      fallback={searchInput} onClose={() => setEditor(null)}
      onSaved={(patch) => setData((current) => ({ ...current, users: patch
        ? current.users.map((user) => user.user_id === editor.user.user_id ? { ...user, ...patch } : user)
        : current.users.filter((user) => user.user_id !== editor.user.user_id) }))} />}
    {lockEditor && <LockAccountModal {...lockEditor} onClose={() => setLockEditor(null)}
      onSaved={(is_locked) => setData((current) => ({ ...current, users: current.users.map((user) =>
        user.user_id === lockEditor.user.user_id ? { ...user, is_locked } : user) }))} />}
  </div>;
}
