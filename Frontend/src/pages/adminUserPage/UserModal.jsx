import { useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import { apiUrl } from "../../config/api";
import { roleLabel } from "./userListing";
import "../adminProductPage/productForm.scss";

function trapFocus(event) {
  if (event.key !== "Tab") return;
  const controls = [...event.currentTarget.querySelectorAll("button,input,textarea,select")].filter((item) => !item.matches(":disabled"));
  const first = controls[0];
  const last = controls.at(-1);
  const active = document.activeElement;
  if ((event.shiftKey && (active === first || active.matches("[tabindex='-1']"))) || (!event.shiftKey && active === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}

export default function UserModal({ user, deleting, opener, fallback, roles, protectedAccount, onClose, onSaved }) {
  const [profile, setProfile] = useState(() => Object.fromEntries(
    ["full_name", "phone", "address"].map((name) => [name, user[name] ?? ""])
  ));
  const [savedRole, setSavedRole] = useState(user.role_id);
  const [draftRole, setDraftRole] = useState(String(user.role_id ?? ""));
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState("");
  const modal = useRef(null);
  const heading = useRef(null);
  const confirm = useRef(null);
  const pending = useRef(false);

  useEffect(() => {
    const dialog = modal.current;
    const alternative = fallback.current;
    dialog.showModal();
    heading.current.focus({ preventScroll: true });
    return () => {
      dialog.close();
      (opener.isConnected ? opener : alternative)?.focus({ preventScroll: true });
    };
  }, [opener, fallback]);

  const selectedRole = roles.find(({ role_id }) => String(role_id) === draftRole);
  const canChangeRole = selectedRole && String(savedRole) !== draftRole && !protectedAccount &&
    !(user.is_locked && Number(selectedRole.role_id) === 1);
  const close = () => { if (!pending.current) onClose(); };

  function showError(field, text) {
    setErrors({ [field]: text });
    if (field !== "submit") requestAnimationFrame(() => modal.current?.querySelector(`#user-edit-${field}`)?.focus());
  }

  async function save(kind) {
    if (pending.current || ((kind === "role" || kind === "delete") && protectedAccount) ||
      (kind === "role" && !canChangeRole)) return;
    if (kind === "profile" && !profile.full_name) return showError("full_name", "Nhập họ và tên.");
    pending.current = true;
    confirm.current?.close();
    setSaving(kind);
    setErrors({});
    setNotice("");
    const url = apiUrl(`/api/users/${user.user_id}`);
    try {
      if (kind === "delete") {
        await axios.delete(url);
        onSaved(null);
        onClose();
      } else if (kind === "role") {
        await axios.put(`${url}/role`, { role_id: selectedRole.role_id });
        setSavedRole(selectedRole.role_id);
        onSaved({ role_id: selectedRole.role_id, role_name: selectedRole.role_name });
        setNotice("Đã cập nhật vai trò.");
      } else {
        await axios.put(url, profile);
        onSaved(profile);
        setNotice("Đã cập nhật thông tin cá nhân.");
      }
    } catch (error) {
      const data = error.response?.data;
      const field = ["full_name", "phone", "address", "role_id"].includes(data?.field) ? data.field : "submit";
      const constrained = kind === "delete" && (error.response?.status === 409 ||
        ["ER_ROW_IS_REFERENCED", "ER_ROW_IS_REFERENCED_2"].includes(data?.error?.code ?? data?.code));
      showError(field, constrained ? "Không thể xóa tài khoản có dữ liệu liên quan."
        : data?.message || "Không thể lưu thay đổi. Hãy thử lại.");
    } finally {
      pending.current = false;
      setSaving("");
    }
  }

  function field(name, label, placeholder, multiline = false) {
    const props = {
      id: `user-edit-${name}`, name, value: profile[name], placeholder, required: name === "full_name",
      onChange: (event) => {
        setProfile((current) => ({ ...current, [name]: event.target.value }));
        setErrors((current) => ({ ...current, [name]: undefined }));
      },
      "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? `user-error-${name}` : undefined,
    };
    return <div className={`product-editor__field${multiline ? " product-editor__field--wide" : ""}`}>
      <label htmlFor={props.id}>{label}{props.required && <span aria-hidden="true"> *</span>}</label>
      {multiline ? <textarea {...props} rows={3} /> : <input {...props} type={name === "phone" ? "tel" : "text"} />}
      {errors[name] && <p role="alert" id={`user-error-${name}`}>{errors[name]}</p>}
    </div>;
  }

  return <>
    <dialog ref={modal} className="admin-modal__content product-editor user-editor" aria-labelledby="user-editor-title"
      onCancel={(event) => { event.preventDefault(); close(); }} onKeyDown={trapFocus}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void save(deleting ? "delete" : "profile"); }} aria-busy={Boolean(saving)}>
        <header className="admin-modal__header product-editor__header">
          <h3 id="user-editor-title" tabIndex={-1} ref={heading}>{deleting ? "Xóa người dùng" : "Cập nhật người dùng"}</h3>
          <AdminButton variant="ghost" icon="fa-xmark" iconOnly disabled={Boolean(saving)} onClick={close} aria-label="Đóng biểu mẫu" />
        </header>
        <div className="product-editor__body">
          {deleting ? <p>Bạn có chắc muốn xóa tài khoản <strong>{user.full_name || user.email}</strong>?</p> : <>
            <fieldset className="product-editor__group" disabled={Boolean(saving)}>
              <legend>Thông tin cá nhân</legend>
              <div className="product-editor__grid">
                {field("full_name", "Họ và tên", "Nhập họ và tên")}
                <div className="product-editor__field"><label htmlFor="user-edit-email">Email</label>
                  <input id="user-edit-email" type="email" value={user.email ?? ""} readOnly />
                  <small>Email chỉ đọc trong biểu mẫu này.</small>
                </div>
                {field("phone", "Số điện thoại", "Nhập số điện thoại")}
                {field("address", "Địa chỉ", "Nhập địa chỉ", true)}
              </div>
            </fieldset>
            <fieldset className="product-editor__group" disabled={Boolean(saving)}>
              <legend>Quyền truy cập</legend>
              <div className="product-editor__field">
                <label htmlFor="user-edit-role_id">Vai trò tài khoản</label>
                <select id="user-edit-role_id" value={draftRole} disabled={protectedAccount}
                  aria-invalid={Boolean(errors.role_id)} aria-describedby={errors.role_id ? "user-role-hint user-role-error" : "user-role-hint"}
                  onChange={(event) => { setDraftRole(event.target.value); setErrors({}); setNotice(""); }}>
                  {!roles.some(({ role_id }) => String(role_id) === String(savedRole)) && <option value={String(savedRole ?? "")}>{roleLabel(user, roles)}</option>}
                  {roles.map((role) => <option key={role.role_id} value={role.role_id}
                    disabled={Boolean(user.is_locked) && Number(role.role_id) === 1}>{roleLabel(role, roles)}</option>)}
                </select>
                <small id="user-role-hint">{protectedAccount ? "Vai trò của tài khoản đang đăng nhập hoặc quản trị viên cuối cùng được giữ nguyên."
                  : "Đổi vai trò thay đổi quyền truy cập. Thao tác này được lưu riêng với thông tin cá nhân."}</small>
                {errors.role_id && <p id="user-role-error" role="alert">{errors.role_id}</p>}
                <div><AdminButton disabled={!canChangeRole} loading={saving === "role"} onClick={() => confirm.current.showModal()}>Lưu vai trò</AdminButton></div>
              </div>
            </fieldset>
          </>}
        </div>
        <footer className="product-editor__footer">
          {errors.submit && <p role="alert">{errors.submit}</p>}
          {notice && <p role="status">{notice}</p>}
          <div><AdminButton disabled={Boolean(saving)} onClick={close}>Đóng</AdminButton>
            <AdminButton type="submit" variant={deleting ? "danger" : "primary"} disabled={Boolean(saving) || (deleting && protectedAccount)}
              loading={saving === "profile" || saving === "delete"}>{deleting ? "Xóa người dùng" : "Lưu thông tin"}</AdminButton></div>
        </footer>
      </form>
    </dialog>
    {!deleting && <dialog ref={confirm} className="admin-modal__content product-editor user-editor-confirm" aria-labelledby="user-role-title" onKeyDown={trapFocus}>
      <form onSubmit={(event) => { event.preventDefault(); void save("role"); }}>
        <header className="admin-modal__header product-editor__header"><h3 id="user-role-title">Xác nhận đổi vai trò</h3></header>
        <div className="product-editor__body"><p>Đổi vai trò của <strong>{user.full_name || user.email}</strong> thành <strong>{selectedRole && roleLabel(selectedRole, roles)}</strong>?</p></div>
        <footer className="product-editor__footer"><div><AdminButton onClick={() => confirm.current.close()}>Quay lại</AdminButton>
          <AdminButton type="submit" variant="primary">Xác nhận đổi vai trò</AdminButton></div></footer>
      </form>
    </dialog>}
  </>;
}
