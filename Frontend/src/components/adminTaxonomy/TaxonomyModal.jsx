import { useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../adminButton";
import { apiUrl } from "../../config/api";
import "../../pages/adminProductPage/productForm.scss";

export default function TaxonomyModal({ config, editor, rows, fallbackFocus, onClose, onSaved }) {
  const { label, endpoint, idKey, nameKey, category } = config;
  const { row, opener, mode } = editor;
  const removing = mode === "delete";
  const [values, setValues] = useState(() => ({
    [nameKey]: row?.[nameKey] ?? "",
    slug: row?.slug ?? "",
    status: row?.status ?? 1,
    ...(category && { description: row?.description ?? "", parent_id: row?.parent_id ?? "", ordering: row?.ordering ?? "" }),
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const dialog = useRef(null);
  const heading = useRef(null);

  useEffect(() => {
    const modal = dialog.current;
    const fallback = fallbackFocus.current;
    modal.showModal();
    heading.current.focus({ preventScroll: true });
    return () => {
      modal.close();
      (opener.isConnected ? opener : fallback)?.focus({ preventScroll: true });
    };
  }, [opener, fallbackFocus]);

  const close = () => { if (!pending.current) onClose(); };
  function trap(event) {
    if (event.key !== "Tab") return;
    const controls = [...dialog.current.querySelectorAll("button, input, select, textarea")].filter((control) => !control.matches(":disabled"));
    const first = controls[0];
    const last = controls.at(-1);
    const active = document.activeElement;
    if ((event.shiftKey && (active === first || active === heading.current)) || (!event.shiftKey && active === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  function change(event) {
    const { name, value } = event.target;
    setValues((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: undefined, submit: undefined }));
  }

  function focusField(name) {
    requestAnimationFrame(() => dialog.current?.querySelector(`#taxonomy-${name}`)?.focus());
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    if (!removing) {
      const invalid = [...event.currentTarget.querySelectorAll("input")].filter((input) => !input.validity.valid);
      if (invalid.length) {
        setErrors(Object.fromEntries(invalid.map(({ name, validity }) =>
          [name, validity.stepMismatch ? "Nhập số nguyên." : "Vui lòng nhập trường này."])));
        focusField(invalid[0].name);
        return;
      }
    }
    pending.current = true;
    setSaving(true);
    setErrors({});
    try {
      const url = apiUrl(row ? `${endpoint}/${row[idKey]}` : endpoint);
      if (removing) await axios.delete(url);
      else if (row) await axios.put(url, values);
      else await axios.post(url, values);
      await onSaved();
      onClose();
    } catch (failure) {
      const { data, status } = failure.response ?? {};
      const field = !removing && Object.hasOwn(values, data?.field) ? data.field : "submit";
      const constrained = removing && (status === 409 || data?.code === "ER_ROW_IS_REFERENCED_2" || data?.code === "ER_ROW_IS_REFERENCED");
      const message = constrained ? `Không thể xóa ${label} đang được sử dụng hoặc có dữ liệu liên quan.`
        : data?.code === "ER_DUP_ENTRY" ? "Tên hoặc slug đã được sử dụng."
          : data?.message || `Không thể ${removing ? "xóa" : "lưu"} ${label}. Hãy thử lại.`;
      setErrors({ [field]: message });
      if (field !== "submit") focusField(field);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function field(name, label, options = {}) {
    const { choices, multiline, wide, ...inputOptions } = options;
    const id = `taxonomy-${name}`;
    const props = {
      id, name, value: values[name], onChange: change,
      "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? `${id}-error` : undefined,
    };
    return <div className={`product-editor__field${wide ? " product-editor__field--wide" : ""}`}>
      <label htmlFor={id}>{label}{inputOptions.required && <span aria-hidden="true"> *</span>}</label>
      {choices ? <select {...props}>{choices.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
        : multiline ? <textarea {...props} {...inputOptions} rows={3} /> : <input {...props} {...inputOptions} />}
      {errors[name] && <p id={`${id}-error`} role="alert">{errors[name]}</p>}
    </div>;
  }

  return <dialog ref={dialog} className="admin-modal__content product-editor taxonomy-editor" aria-labelledby="taxonomy-title"
    onCancel={(event) => { event.preventDefault(); close(); }} onKeyDown={trap}
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <form noValidate onSubmit={submit} aria-busy={saving}>
      <header className="admin-modal__header product-editor__header">
        <h3 id="taxonomy-title" ref={heading} tabIndex={-1}>{removing ? "Xóa" : row ? "Cập nhật" : "Thêm"} {label}</h3>
        <AdminButton icon="fa-xmark" iconOnly variant="ghost" onClick={close} disabled={saving} aria-label="Đóng biểu mẫu" />
      </header>
      <div className="product-editor__body">
        {removing ? <p>Bạn có chắc muốn xóa {label} <strong>{row[nameKey]}</strong>?</p> :
          <fieldset className="product-editor__group" disabled={saving}>
            <legend>Thông tin {label}</legend>
            <div className="product-editor__grid">
              {field(nameKey, `Tên ${label}`, { required: true, placeholder: `Nhập tên ${label}`, wide: true })}
              {field("slug", "Slug", { required: true, placeholder: "vi-du-slug" })}
              {field("status", "Trạng thái", { choices: [[1, "Hiển thị"], [0, "Ẩn"]] })}
              {category && <>
                {field("parent_id", "Danh mục cha", { choices: [["", "Không có"], ...rows.filter((item) => item[idKey] !== row?.[idKey]).map((item) => [item[idKey], item[nameKey]])] })}
                {field("ordering", "Thứ tự", { type: "number", required: true, placeholder: "Ví dụ 1" })}
                {field("description", "Mô tả", { multiline: true, wide: true, placeholder: "Nhập mô tả danh mục" })}
              </>}
            </div>
          </fieldset>}
      </div>
      <footer className="product-editor__footer">
        {errors.submit && <p role="alert">{errors.submit}</p>}
        <div><AdminButton disabled={saving} onClick={close}>Hủy</AdminButton>
          <AdminButton variant={removing ? "danger" : "primary"} type="submit" loading={saving}>
            {removing ? `Xóa ${label}` : row ? "Cập nhật" : `Lưu ${label}`}
          </AdminButton></div>
      </footer>
    </form>
  </dialog>;
}
