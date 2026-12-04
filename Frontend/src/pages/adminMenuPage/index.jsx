import { useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import OutlineIcon from "../../components/header/OutlineIcon";
import { apiUrl } from "../../config/api";
import { filterMenus } from "./menuForm";
import MenuEditor from "./MenuEditor";
import "../../components/adminTaxonomy/style.scss";
import "./style.scss";

export default function AdminMenuPage() {
  const [menus, setMenus] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState(null);
  const addButton = useRef(null);

  async function load(signal, refresh = false) {
    if (!refresh) setLoading(true);
    setError(false);
    try {
      const { data } = await axios.get(apiUrl("/api/menus"), { signal });
      if (!signal?.aborted) setMenus(data);
    } catch {
      if (!signal?.aborted) setError(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) load(controller.signal); });
    return () => controller.abort();
  }, []);

  function open(event, menu = null, deleting = false) {
    setNotice("");
    setEditor({ opener: event.currentTarget, menu, deleting });
  }

  function reset() {
    setSearch("");
    setStatus("");
  }

  const displayed = filterMenus(menus, search, status);
  const stats = [
    ["Tổng menu", "fa-bars", menus.length],
    ["Đang hiển thị", "fa-eye", menus.filter((menu) => Number(menu.status) === 1).length],
    ["Đang ẩn", "fa-eye-slash", menus.filter((menu) => Number(menu.status) === 0).length],
  ];

  return <div className="admin-taxonomy admin-menu-page">
    <header className="admin-taxonomy__header">
      <div><h2>Quản lý menu</h2><p>Quản lý tên, đường dẫn và thứ tự điều hướng trên Header cửa hàng.</p></div>
      <AdminButton ref={addButton} variant="primary" icon="fa-plus" onClick={(event) => open(event)}>Thêm menu</AdminButton>
    </header>
    <div className="admin-stats" aria-label="Thống kê menu">
      {stats.map(([label, icon, value]) => <div className="admin-stats__card" key={label}>
        <span className="admin-stats__label"><span><i className={`fa-solid ${icon}`} aria-hidden="true" /></span>{label}</span>
        <p>{loading || error ? "—" : value}</p>
      </div>)}
    </div>
    <div className="admin-taxonomy__filters" role="group" aria-label="Bộ lọc menu">
      <label><OutlineIcon name="search" />
        <input type="search" aria-label="Tìm theo tên menu hoặc đường dẫn" placeholder="Tìm theo tên menu hoặc đường dẫn"
          value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <select aria-label="Lọc theo trạng thái" value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="">Tất cả trạng thái</option><option value="1">Hiển thị</option><option value="0">Đang ẩn</option>
      </select>
      <AdminButton icon="fa-rotate-left" variant="ghost" onClick={reset}>Xóa bộ lọc</AdminButton>
    </div>
    <section className="admin-taxonomy__listing" aria-label="Danh sách menu" aria-busy={loading}>
      {notice && <p className="admin-taxonomy__notice" role="status">{notice}</p>}
      {loading ? <p className="admin-loading-state" role="status">Đang tải menu…</p>
        : error ? <div className="admin-error-state">
          <p role="alert">Không thể tải danh sách menu.</p>
          <AdminButton icon="fa-rotate-right" onClick={() => load()}>Thử lại</AdminButton>
        </div> : <>
          <p className="admin-taxonomy__count" role="status">Tìm thấy {displayed.length} trên {menus.length} menu</p>
          {displayed.length ? <div className="admin-table-wrap" role="region" aria-label="Bảng menu có thể cuộn" tabIndex={0}>
            <table className="admin-table admin-taxonomy__table">
              <thead><tr>{["ID", "Tên menu", "Đường dẫn", "Thứ tự", "Trạng thái", "Thao tác"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
              <tbody>{displayed.map((menu) => {
                const active = Number(menu.status) === 1;
                return <tr key={menu.menu_id}>
                  <td>{menu.menu_id}</td><th scope="row">{menu.menu_name}</th><td>{menu.slug}</td><td>{menu.ordering}</td>
                  <td><span className={`admin-status admin-status--${active ? "active" : "inactive"}`}>{active ? "Hiển thị" : "Đang ẩn"}</span></td>
                  <td><div className="admin-actions">
                    <AdminButton size="sm" icon="fa-pen" aria-label={`Sửa menu ${menu.menu_name}`} onClick={(event) => open(event, menu)}>Sửa</AdminButton>
                    <AdminButton size="sm" variant="danger" icon="fa-trash-can" aria-label={`Xóa menu ${menu.menu_name}`} onClick={(event) => open(event, menu, true)}>Xóa</AdminButton>
                  </div></td>
                </tr>;
              })}</tbody>
            </table>
          </div> : <div className="admin-empty-state">
            <OutlineIcon name="search" />
            <h3>{menus.length ? "Không tìm thấy menu" : "Chưa có menu"}</h3>
            {menus.length > 0 && <AdminButton variant="ghost" onClick={reset}>Xóa bộ lọc</AdminButton>}
          </div>}
        </>}
    </section>
    {editor && <MenuEditor editor={editor} menus={menus} addButton={addButton} onClose={() => setEditor(null)}
      onSaved={async (message) => { setNotice(message); await load(undefined, true); }} />}
  </div>;
}
