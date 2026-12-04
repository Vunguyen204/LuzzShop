import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../adminButton";
import OutlineIcon from "../header/OutlineIcon";
import { megaCategoryIcon } from "../header/navigation";
import { apiUrl } from "../../config/api";
import { categoryRows, matchesTaxonomy } from "./listing";
import TaxonomyModal from "./TaxonomyModal";
import "./style.scss";

const configs = {
  category: { label: "danh mục", nameKey: "category_name", idKey: "category_id", endpoint: "/api/categories", category: true, icon: "category",
    description: "Quản lý cấu trúc danh mục và trạng thái hiển thị." },
  brand: { label: "thương hiệu", nameKey: "brand_name", idKey: "brand_id", endpoint: "/api/brands", icon: "quality",
    description: "Quản lý tên, slug và trạng thái hiển thị của thương hiệu." },
};

const childCategoryIcons = new Map([["quan", "shorts"], ["ao", "shirt"]]);

export default function AdminTaxonomy({ kind }) {
  const config = configs[kind];
  const { label, nameKey, idKey, endpoint, category, icon, description } = config;
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState(null);
  const add = useRef(null);

  const load = useCallback(async (signal, refresh = false) => {
    if (!refresh) setLoading(true);
    setError(false);
    try {
      const { data } = await axios.get(apiUrl(endpoint), { signal });
      if (!signal?.aborted) setRows(data);
    } catch {
      if (!signal?.aborted) setError(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) load(controller.signal); });
    return () => controller.abort();
  }, [load]);

  const open = (event, mode, row) => {
    setNotice("");
    setEditor({ mode, row, opener: event.currentTarget });
  };
  const reset = () => { setSearch(""); setStatus(""); };
  const displayed = (category ? categoryRows(rows) : rows.map((row) => ({ row, depth: 0 })))
    .filter(({ row }) => matchesTaxonomy(row, nameKey, search, status));
  const stats = [
    [`Tổng ${label}`, icon, rows.length],
    ["Đang hiển thị", "quality", rows.filter((row) => Number(row.status) === 1).length],
    ["Đang ẩn", "bookmark", rows.filter((row) => Number(row.status) === 0).length],
  ];
  const headers = ["ID", `Tên ${label}`, ...(category ? ["Danh mục cha", "Mô tả", "Thứ tự"] : []), "Trạng thái", "Thao tác"];
  const names = category ? new Map(rows.map((row) => [String(row.category_id), row.category_name])) : null;

  return <div className="admin-taxonomy">
    <header className="admin-taxonomy__header">
      <div><h2>Quản lý {label}</h2><p>{description}</p></div>
      <AdminButton ref={add} variant="primary" icon="fa-plus" onClick={(event) => open(event, "add")}>Thêm {label}</AdminButton>
    </header>
    <div className="admin-stats" aria-label={`Thống kê ${label}`}>
      {stats.map(([title, statIcon, value]) => <div className="admin-stats__card" key={title}>
        <span className="admin-stats__label"><span><OutlineIcon name={statIcon} /></span>{title}</span>
        <p>{loading || error ? "—" : value}</p>
      </div>)}
    </div>
    <div className="admin-taxonomy__filters" role="group" aria-label={`Bộ lọc ${label}`}>
      <label><OutlineIcon name="search" /><input aria-label={`Tìm ${label} theo tên hoặc slug`} placeholder="Tìm theo tên hoặc slug"
        type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <select aria-label="Lọc theo trạng thái" value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="">Tất cả trạng thái</option><option value="1">Đang hiển thị</option><option value="0">Đang ẩn</option>
      </select>
      <AdminButton icon="fa-rotate-left" variant="ghost" onClick={reset}>Xóa bộ lọc</AdminButton>
    </div>

    <section className="admin-taxonomy__listing" aria-label={`Danh sách ${label}`} aria-busy={loading}>
      {notice && <p className="admin-taxonomy__notice" role="status">{notice}</p>}
      {loading ? <p className="admin-loading-state" role="status">Đang tải {label}…</p>
        : error ? <div className="admin-error-state">
          <p role="alert">Không thể tải danh sách {label}.</p>
          <AdminButton icon="fa-rotate-right" onClick={() => load()}>Thử lại</AdminButton>
        </div> : <>
          <p className="admin-taxonomy__count" role="status">{displayed.length} kết quả</p>
          {displayed.length ? <div className="admin-table-wrap" role="region" aria-label={`Bảng ${label} có thể cuộn`} tabIndex={0}>
            <table className={`admin-table admin-taxonomy__table${category ? " admin-taxonomy__table--category" : ""}`}>
              <thead><tr>{headers.map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
              <tbody>{displayed.map(({ row, depth }) => {
                const active = Number(row.status) === 1;
                const child = category && Boolean(row.parent_id);
                const rowIcon = category ? (childCategoryIcons.get(row.slug) ?? megaCategoryIcon(row.slug)) : icon;
                return <tr key={row[idKey]}>
                  <td>{row[idKey]}</td>
                  <th scope="row">
                    <div className="admin-taxonomy__name" data-icon={rowIcon} style={{ "--indent": Math.min(child ? Math.max(1, depth) : 0, 4) }}>
                      <OutlineIcon name={rowIcon} />
                      <span><strong>{row[nameKey]}</strong><small>{row.slug}</small></span>
                    </div>
                  </th>
                  {category && <>
                    <td>{row.parent_name || names.get(String(row.parent_id)) || (child ? `#${row.parent_id}` : "Không có")}</td>
                    <td>{row.description || "—"}</td><td>{row.ordering}</td>
                  </>}
                  <td><span className={`admin-status admin-status--${active ? "active" : "inactive"}`}>{active ? "Hiển thị" : "Ẩn"}</span></td>
                  <td><div className="admin-actions">
                    <AdminButton size="sm" icon="fa-pen" aria-label={`Sửa ${label} ${row[nameKey]}`} onClick={(event) => open(event, "edit", row)}>Sửa</AdminButton>
                    <AdminButton size="sm" icon="fa-trash-can" variant="danger" aria-label={`Xóa ${label} ${row[nameKey]}`} onClick={(event) => open(event, "delete", row)}>Xóa</AdminButton>
                  </div></td>
                </tr>;
              })}</tbody>
            </table>
          </div> : <div className="admin-empty-state">
            <OutlineIcon name={icon} />
            <h3>{rows.length ? `Không tìm thấy ${label}` : `Chưa có ${label}`}</h3>
            {rows.length > 0 && <AdminButton variant="ghost" onClick={reset}>Xóa bộ lọc</AdminButton>}
          </div>}
        </>}
    </section>
    {editor && <TaxonomyModal config={config} editor={editor} rows={rows} fallbackFocus={add} onClose={() => setEditor(null)}
      onSaved={async () => {
        setNotice(`Đã ${{ add: "thêm", edit: "cập nhật", delete: "xóa" }[editor.mode]} ${label}.`);
        await load(undefined, true);
      }} />}
  </div>;
}
