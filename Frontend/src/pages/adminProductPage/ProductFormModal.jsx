import { useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import ProductImage from "../../components/productImage";
import { apiUrl } from "../../config/api";
import { displayPrice, priceError } from "./productFormValues";
import "./productForm.scss";

const fields = {
  product_name: "", slug: "", sku: "", category_id: "", brand_id: "",
  description: "", price: "", old_price: "", image_url: "",
};
const required = {
  product_name: "Nhập tên sản phẩm.",
  category_id: "Chọn danh mục.",
  brand_id: "Chọn thương hiệu.",
};

function Field({ name, label, required = false, hint, error, wide, children }) {
  const id = `product-form-${name}`;
  return <div className={`product-editor__field${wide ? " product-editor__field--wide" : ""}`}>
    <label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    {children({
      id, name, required,
      "aria-invalid": Boolean(error),
      "aria-describedby": [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined,
    })}
    {hint && <small id={`${id}-hint`}>{hint}</small>}
    {error && <p id={`${id}-error`} role="alert">{error}</p>}
  </div>;
}

function PriceInput({ value, ...props }) {
  const [focused, setFocused] = useState(false);
  return <div className="product-editor__money">
    <input {...props} inputMode="decimal" value={focused ? value : displayPrice(value)}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
    <span aria-hidden="true">₫</span>
  </div>;
}

export default function ProductFormModal({ product, opener, categories, brands, onClose, onSaved }) {
  const [values, setValues] = useState(() => Object.fromEntries(Object.entries(fields)
    .map(([name, initial]) => [name, String(product?.[name] ?? initial)])));
  const [selection, setSelection] = useState(null);
  const file = selection?.file;
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const dialog = useRef(null);
  const title = useRef(null);
  const fileInput = useRef(null);
  const upload = useRef(null);
  const pending = useRef(false);

  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    title.current.focus({ preventScroll: true });
    return () => {
      modal.close();
      opener?.focus({ preventScroll: true });
    };
  }, [opener]);

  useEffect(() => {
    return () => { if (selection) URL.revokeObjectURL(selection.preview); };
  }, [selection]);

  function change(event) {
    const { name, value } = event.target;
    const next = name === "price" || name === "old_price" ? value.replace(",", ".") : value;
    setValues((current) => ({ ...current, [name]: next }));
    setErrors((current) => ({ ...current, [name]: undefined, submit: undefined }));
  }

  function selectFile(event) {
    const next = event.target.files[0];
    if (!next) return;
    event.target.value = "";
    const error = !/\.(jpe?g|png|webp)$/i.test(next.name) ? "Chọn ảnh JPG, PNG hoặc WebP."
      : next.size > 5 * 1024 * 1024 ? "Ảnh vượt giới hạn 5 MB." : "";
    setErrors((current) => ({ ...current, image_url: error || undefined, submit: undefined }));
    if (!error) setSelection({ file: next, preview: URL.createObjectURL(next) });
  }

  function clearFile(removeImage) {
    setSelection(null);
    upload.current = null;
    if (removeImage) setValues((current) => ({ ...current, image_url: "" }));
    setErrors((current) => ({ ...current, image_url: undefined, submit: undefined }));
  }

  function focusField(name) {
    requestAnimationFrame(() => {
      dialog.current?.querySelector(`[id="product-form-${name}"]`)?.focus();
    });
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;

    const invalid = {};
    for (const [name, message] of Object.entries(required)) {
      if (!values[name]) invalid[name] = message;
    }
    for (const name of ["price", "old_price"]) {
      const message = priceError(values[name], String(product?.[name] ?? ""), name === "price");
      if (message) invalid[name] = message;
    }
    if (Object.keys(invalid).length) {
      setErrors(invalid);
      focusField(Object.keys(invalid)[0]);
      return;
    }

    pending.current = true;
    setSaving(true);
    setErrors({});
    let stage = "submit";
    try {
      let image = values.image_url;
      if (file) {
        stage = "image_url";
        const brand = brands.find(({ brand_id }) => Number(brand_id) === Number(values.brand_id));
        if (!brand) {
          setErrors({ brand_id: "Chọn thương hiệu trước khi tải ảnh." });
          focusField("brand_id");
          return;
        }
        if (upload.current?.file !== file || upload.current?.brand !== brand.slug) {
          const body = new FormData();
          body.append("brand_slug", brand.slug);
          body.append("image", file);
          const { data } = await axios.post(apiUrl("/api/products/upload"), body);
          upload.current = { file, brand: brand.slug, image: data.image_url };
        }
        image = upload.current.image;
      }

      stage = "submit";
      const payload = { ...values, image_url: image || null };
      if (product) await axios.put(apiUrl(`/api/products/${product.product_id}`), payload);
      else await axios.post(apiUrl("/api/products"), payload);
      onSaved();
      onClose();
    } catch (error) {
      const { status, data } = error.response ?? {};
      const field = status === 409 && ["sku", "slug"].includes(data?.field) ? data.field : stage;
      setErrors({ [field]: data?.message || (stage === "image_url" ? "Tải ảnh thất bại. Hãy thử lại." : "Lưu sản phẩm thất bại. Hãy thử lại.") });
      if (field !== "submit") focusField(field);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function trapFocus(event) {
    if (event.key !== "Tab") return;
    const active = document.activeElement;
    const controls = [...dialog.current.querySelectorAll("button, input, select, textarea")]
      .filter((control) => !control.matches(":disabled, [hidden]"));
    const first = controls[0];
    const last = controls.at(-1);
    if ((event.shiftKey && (active === first || active === title.current)) || (!event.shiftKey && active === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  const input = (props) => <input {...props} value={values[props.name]} onChange={change} />;
  const select = (props, options, placeholder) => <select {...props} value={values[props.name]} onChange={change}>
    <option value="">{placeholder}</option>
    {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
  </select>;
  const image = selection?.preview || values.image_url;

  return (
    <dialog ref={dialog} className="admin-modal__content product-editor" aria-labelledby="product-form-title"
      onCancel={(event) => { event.preventDefault(); if (!pending.current) onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget && !pending.current) onClose(); }}
      onKeyDown={trapFocus}>
      <form noValidate onSubmit={submit} aria-busy={saving}>
        <header className="admin-modal__header product-editor__header">
          <h3 id="product-form-title" ref={title} tabIndex={-1}>{product ? "Cập nhật sản phẩm" : "Thêm sản phẩm"}</h3>
          <AdminButton icon="fa-xmark" iconOnly variant="ghost" onClick={onClose} disabled={saving} aria-label="Đóng biểu mẫu" />
        </header>
        <div className="product-editor__body">
          <fieldset className="product-editor__group" disabled={saving}>
            <legend>Thông tin cơ bản</legend>
            <div className="product-editor__grid">
              <Field name="product_name" label="Tên sản phẩm" required wide error={errors.product_name}>
                {(props) => input({ ...props, placeholder: "Nhập tên sản phẩm" })}
              </Field>
              <Field name="slug" label="Slug" hint="Định danh trong đường dẫn sản phẩm." error={errors.slug}>
                {(props) => input({ ...props, placeholder: "vi-du-ten-san-pham" })}
              </Field>
              <Field name="sku" label="SKU" hint="Mã quản lý sản phẩm." error={errors.sku}>
                {(props) => input({ ...props, placeholder: "Ví dụ ABC-001" })}
              </Field>
              <Field name="category_id" label="Danh mục" required error={errors.category_id}>
                {(props) => select(props, categories.map(({ category_id, category_name }) => [category_id, category_name]), "Chọn danh mục")}
              </Field>
              <Field name="brand_id" label="Thương hiệu" required error={errors.brand_id}>
                {(props) => select(props, brands.map(({ brand_id, brand_name }) => [brand_id, brand_name]), "Chọn thương hiệu")}
              </Field>
              <Field name="description" label="Mô tả" wide>
                {(props) => <textarea {...props} value={values.description} onChange={change} placeholder="Nhập mô tả sản phẩm" rows={3} />}
              </Field>
            </div>
          </fieldset>
          <fieldset className="product-editor__group" disabled={saving}>
            <legend>Thông tin giá bán</legend>
            <div className="product-editor__grid">
              <Field name="price" label="Giá bán" required hint="Nhập số đồng, ví dụ 460000." error={errors.price}>
                {(props) => <PriceInput {...props} placeholder="460.000" value={values.price} onChange={change} />}
              </Field>
              <Field name="old_price" label="Giá cũ" hint="Để trống nếu sản phẩm không có giá cũ." error={errors.old_price}>
                {(props) => <PriceInput {...props} placeholder="Ví dụ 520.000" value={values.old_price} onChange={change} />}
              </Field>
            </div>
          </fieldset>
          <fieldset className="product-editor__group" disabled={saving}>
            <legend>Hình ảnh sản phẩm</legend>
            <div className="product-editor__image">
              {image && <ProductImage src={image} alt="Xem trước ảnh sản phẩm" />}
              <div>
                <input ref={fileInput} type="file" accept=".jpg,.jpeg,.png,.webp" hidden onChange={selectFile} />
                <button type="button" id="product-form-image_url" className="product-editor__picker"
                  aria-describedby={errors.image_url ? "product-image-hint product-image-error" : "product-image-hint"}
                  onClick={() => fileInput.current.click()}>{image ? "Thay ảnh" : "Chọn ảnh"}</button>
                <small id="product-image-hint">JPG, PNG hoặc WebP, tối đa 5 MB.</small>
                {file && <small className="product-editor__filename">{file.name}</small>}
                {errors.image_url && <p id="product-image-error" role="alert">{errors.image_url}</p>}
                <div className="product-editor__image-actions">
                  {file && <AdminButton size="sm" variant="ghost" onClick={() => clearFile(false)}>Hủy chọn ảnh</AdminButton>}
                  {image && <AdminButton size="sm" variant="ghost" onClick={() => clearFile(true)}>Bỏ ảnh khỏi sản phẩm</AdminButton>}
                </div>
              </div>
            </div>
          </fieldset>
        </div>
        <footer className="product-editor__footer">
          {errors.submit && <p role="alert">{errors.submit}</p>}
          <div>
            <AdminButton onClick={onClose} disabled={saving}>Hủy</AdminButton>
            <AdminButton variant="primary" icon="fa-floppy-disk" type="submit" loading={saving}>{product ? "Cập nhật" : "Lưu sản phẩm"}</AdminButton>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
