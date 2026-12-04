import { useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import { apiUrl } from "../../config/api";
import { validateMenu } from "./menuForm";
import "../adminProductPage/productForm.scss";

export default function MenuEditor({ editor, menus, addButton, onClose, onSaved }) {
  const { menu, deleting, opener } = editor;
  const [fields, setFields] = useState(() => ({
    menu_name: menu?.menu_name ?? "",
    slug: menu?.slug ?? "",
    ordering: menu?.ordering ?? "",
    status: menu?.status ?? 1,
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const dialog = useRef(null);
  const heading = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    const fallback = addButton.current;
    element.showModal();
    heading.current.focus({ preventScroll: true });
    return () => {
      element.close();
      (opener.isConnected ? opener : fallback)?.focus({ preventScroll: true });
    };
  }, [opener, addButton]);

  function close() {
    if (!pending.current) onClose();
  }

  function trap(event) {
    if (event.key !== "Tab") return;
    const controls = [...dialog.current.querySelectorAll("button, input, select")].filter((node) => !node.matches(":disabled"));
    const first = controls[0];
    const last = controls.at(-1);
    const focused = document.activeElement;
    if ((event.shiftKey && (focused === first || focused === heading.current)) || (!event.shiftKey && focused === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  function change(event) {
    const { name, value } = event.target;
    setFields((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: undefined, submit: undefined }));
  }

  function focusField(name) {
    requestAnimationFrame(() => dialog.current?.querySelector(`#menu-${name}`)?.focus());
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const validation = deleting ? null : validateMenu(fields, menus, menu?.menu_id);
    const invalid = Object.keys(validation?.errors ?? {});
    if (invalid.length) {
      setErrors(validation.errors);
      focusField(invalid[0]);
      return;
    }

    pending.current = true;
    setSaving(true);
    setErrors({});
    try {
      const url = apiUrl(menu ? `/api/menus/${menu.menu_id}` : "/api/menus");
      if (deleting) await axios.delete(url);
      else if (menu) await axios.put(url, validation.payload);
      else await axios.post(url, validation.payload);
      await onSaved(deleting ? "Đã xóa menu." : menu ? "Đã cập nhật menu." : "Đã thêm menu.");
      onClose();
    } catch (failure) {
      const { status, data } = failure.response ?? {};
      if (!deleting && status === 409) {
        setErrors({ slug: "Đường dẫn này đã được sử dụng." });
        focusField("slug");
      } else {
        setErrors({ submit: data?.message || (deleting ? "Không thể xóa menu. Hãy thử lại." : "Không thể lưu menu. Hãy thử lại.") });
      }
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function field(name, label, { hint, wide, choices, ...options } = {}) {
    const id = `menu-${name}`;
    const describedBy = [hint && `${id}-hint`, errors[name] && `${id}-error`].filter(Boolean).join(" ");
    const props = { id, name, value: fields[name], onChange: change, "aria-invalid": errors[name] ? true : undefined, "aria-describedby": describedBy || undefined };
    return <div className={`product-editor__field${wide ? " product-editor__field--wide" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {choices ? <select {...props}>{choices.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select> : <input {...props} {...options} />}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
      {errors[name] && <p id={`${id}-error`} role="alert">{errors[name]}</p>}
    </div>;
  }

  return <dialog ref={dialog} className="admin-modal__content product-editor menu-editor" aria-labelledby="menu-editor-title"
    onKeyDown={trap} onCancel={(event) => { event.preventDefault(); close(); }}>
    <form noValidate onSubmit={submit} aria-busy={saving}>
      <header className="admin-modal__header product-editor__header">
        <h3 id="menu-editor-title" ref={heading} tabIndex={-1}>{deleting ? "Xóa menu" : menu ? "Sửa menu" : "Thêm menu"}</h3>
        <AdminButton icon="fa-xmark" iconOnly variant="ghost" aria-label="Đóng biểu mẫu" onClick={close} disabled={saving} />
      </header>
      <div className="product-editor__body">
        {deleting ? <><p>Bạn có chắc muốn xóa menu <strong>{menu.menu_name}</strong>?</p>
          <p>Mục điều hướng sẽ biến mất khỏi Header. Đường dẫn của trang vẫn truy cập được.</p></> :
          <fieldset className="menu-editor__fields" disabled={saving}>
            <div className="product-editor__grid">
              {field("menu_name", "Tên menu", { required: true, wide: true, placeholder: "Nhập tên hiển thị" })}
              {field("slug", "Đường dẫn", { required: true, wide: true, placeholder: "/san-pham", hint: "Nhập đường dẫn bắt đầu bằng /." })}
              {field("ordering", "Thứ tự", { type: "number", min: 0, step: 1, required: true, placeholder: "Ví dụ 1", hint: "Số nhỏ hơn hiển thị trước." })}
              {field("status", "Trạng thái", { choices: [[1, "Hiển thị"], [0, "Đang ẩn"]] })}
            </div>
            <p className="menu-editor__hint">Ẩn menu chỉ loại bỏ mục điều hướng khỏi Header, không vô hiệu hóa đường dẫn của trang.</p>
          </fieldset>}
      </div>
      <footer className="product-editor__footer">
        {errors.submit && <p role="alert">{errors.submit}</p>}
        <div><AdminButton onClick={close} disabled={saving}>Hủy</AdminButton>
          <AdminButton type="submit" variant={deleting ? "danger" : "primary"} loading={saving}>{deleting ? "Xóa menu" : "Lưu menu"}</AdminButton></div>
      </footer>
    </form>
  </dialog>;
}
