import { useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import ProductImage from "../../components/productImage";
import { apiUrl } from "../../config/api";
import { sizeLabel, variantImage } from "./variantValues";
import "../adminProductPage/productForm.scss";

const titles = { add: "Thêm biến thể", edit: "Cập nhật biến thể", delete: "Xóa biến thể" };

export default function VariantModal({ mode, variant, product, productId, opener, fallbackFocus, onClose, onSaved }) {
  const [values, setValues] = useState(() => ({
    color: variant?.color ?? "", size: variant?.size ?? "", stock: String(variant?.stock ?? ""), image_url: variant?.image_url ?? "",
  }));
  const [selection, setSelection] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const modal = useRef(null);
  const title = useRef(null);
  const input = useRef(null);
  const pending = useRef(false);
  const upload = useRef(null);
  const removing = mode === "delete";
  const image = selection?.url || variantImage(values.image_url, product.brand_slug);

  useEffect(() => {
    const dialog = modal.current;
    const fallback = fallbackFocus.current;
    dialog.showModal();
    title.current.focus({ preventScroll: true });
    return () => {
      dialog.close();
      const target = opener?.isConnected ? opener : fallback;
      target?.focus({ preventScroll: true });
    };
  }, [opener, fallbackFocus]);

  useEffect(() => () => { if (selection) URL.revokeObjectURL(selection.url); }, [selection]);

  function change(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined, submit: undefined }));
  }

  function choose(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = "";
    const error = !/\.(jpe?g|png|webp)$/i.test(file.name) ? "Chọn ảnh JPG, PNG hoặc WebP."
      : file.size > 5 * 1024 * 1024 ? "Ảnh vượt giới hạn 5 MB." : "";
    setErrors((current) => ({ ...current, image_url: error || undefined }));
    if (!error) setSelection({ file, url: URL.createObjectURL(file) });
  }

  function clearImage(remove) {
    setSelection(null);
    upload.current = null;
    if (remove) setValues((current) => ({ ...current, image_url: "" }));
    setErrors((current) => ({ ...current, image_url: undefined }));
  }

  function fail(field, message) {
    setErrors({ [field]: message });
    if (field !== "submit") requestAnimationFrame(() => modal.current?.querySelector(`#variant-${field}`)?.focus());
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    if (!removing) {
      const form = event.currentTarget;
      if (!form.elements.color.validity.valid) return fail("color", "Nhập màu sắc.");
      if (mode !== "edit" && !form.elements.stock.validity.valid) return fail("stock", "Nhập số nguyên từ 0 trở lên.");
    }
    pending.current = true;
    setSaving(true);
    setErrors({});
    let stage = "submit";
    try {
      if (removing) {
        await axios.delete(apiUrl(`/api/product-variants/${variant.variant_id}`));
      } else {
        let imageUrl = values.image_url;
        if (selection) {
          stage = "image_url";
          if (upload.current?.file !== selection.file) {
            const body = new FormData();
            body.append("brand_slug", product.brand_slug);
            body.append("image", selection.file);
            const { data } = await axios.post(apiUrl("/api/product-variants/upload/image"), body);
            upload.current = { file: selection.file, url: data.image_url };
          }
          imageUrl = upload.current.url;
        }
        stage = "submit";
        const { stock, ...metadata } = values;
        const payload = { product_id: productId, ...metadata, ...(mode === "edit" ? {} : { stock }), image_url: imageUrl || null };
        if (mode === "edit") await axios.put(apiUrl(`/api/product-variants/${variant.variant_id}`), payload);
        else await axios.post(apiUrl("/api/product-variants"), payload);
      }
      await onSaved();
      onClose();
    } catch (error) {
      const data = error.response?.data;
      const field = !removing && ["color", "size", "stock", "image_url"].includes(data?.field) ? data.field : stage;
      fail(field, data?.message || (removing ? "Không thể xóa biến thể. Hãy thử lại." : "Không thể lưu biến thể. Hãy thử lại."));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function trap(event) {
    if (event.key !== "Tab") return;
    const controls = [...modal.current.querySelectorAll("button, input")].filter((control) => !control.matches(":disabled, [hidden]"));
    const first = controls[0];
    const last = controls.at(-1);
    const active = document.activeElement;
    if ((event.shiftKey && (active === first || active === title.current)) || (!event.shiftKey && active === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  function field(name, label, props) {
    const error = errors[name];
    const value = name === "size" && values.size === "<>" ? "" : values[name];
    return <div className="product-editor__field">
      <label htmlFor={`variant-${name}`}>{label}{props.required && <span aria-hidden="true"> *</span>}</label>
      <input id={`variant-${name}`} name={name} value={value} onChange={change} {...props}
        aria-invalid={Boolean(error)} aria-describedby={error ? `variant-${name}-error` : undefined} />
      {error && <p id={`variant-${name}-error`} role="alert">{error}</p>}
    </div>;
  }

  const closeWhenIdle = () => { if (!pending.current) onClose(); };
  return (
    <dialog ref={modal} className={`admin-modal__content product-editor variant-editor${removing ? " variant-editor--delete" : ""}`}
      aria-labelledby="variant-title" onKeyDown={trap}
      onClick={(event) => { if (event.target === event.currentTarget) closeWhenIdle(); }}
      onCancel={(event) => { event.preventDefault(); closeWhenIdle(); }}>
      <form onSubmit={submit} noValidate aria-busy={saving}>
        <header className="admin-modal__header product-editor__header">
          <h3 id="variant-title" ref={title} tabIndex={-1}>{titles[mode]}</h3>
          <AdminButton icon="fa-xmark" iconOnly variant="ghost" disabled={saving} onClick={closeWhenIdle} aria-label="Đóng biểu mẫu" />
        </header>
        <div className="product-editor__body">
          <div className="variant-editor__product"><strong>{product.product_name}</strong>{product.sku && <small>SKU {product.sku}</small>}</div>
          {removing ? <section>
            <p>Bạn có chắc muốn xóa biến thể này?</p>
            <dl className="variant-editor__identity">
              <div><dt>Màu sắc</dt><dd>{variant.color}</dd></div>
              <div><dt>Kích thước</dt><dd>{sizeLabel(variant.size)}</dd></div>
            </dl>
          </section> : <>
            <fieldset className="product-editor__group" disabled={saving}>
              <legend>Thông tin biến thể</legend>
              <div className="product-editor__grid">
                {field("color", "Màu sắc", { placeholder: "Ví dụ Xanh lá", required: true })}
                {field("size", "Kích thước", { placeholder: values.size === "<>" ? sizeLabel(values.size) : "Ví dụ M, L hoặc 40" })}
                {mode === "edit" ? <p>Điều chỉnh số lượng tại mục Tồn kho.</p>
                  : field("stock", "Tồn kho ban đầu (sản phẩm)", { placeholder: "Ví dụ 10", type: "number", min: 0, step: 1, required: true })}
              </div>
            </fieldset>
            <fieldset className="product-editor__group" disabled={saving}>
              <legend>Ảnh biến thể</legend>
              <div className="product-editor__image">
                {image && <ProductImage src={image} alt="Xem trước ảnh biến thể" />}
                <div>
                  <input ref={input} type="file" accept=".jpg,.jpeg,.png,.webp" hidden onChange={choose} />
                  <button type="button" id="variant-image_url" className="product-editor__picker" onClick={() => input.current.click()}
                    aria-describedby={errors.image_url ? "variant-image-hint variant-image-error" : "variant-image-hint"}>{image ? "Thay ảnh" : "Chọn ảnh"}</button>
                  <small id="variant-image-hint">JPG, PNG hoặc WebP, tối đa 5 MB.</small>
                  {selection && <small className="product-editor__filename">{selection.file.name}</small>}
                  {errors.image_url && <p id="variant-image-error" role="alert">{errors.image_url}</p>}
                  <div className="product-editor__image-actions">
                    {selection && <AdminButton size="sm" variant="ghost" onClick={() => clearImage(false)}>Hủy chọn ảnh</AdminButton>}
                    {image && <AdminButton size="sm" variant="ghost" onClick={() => clearImage(true)}>Bỏ ảnh khỏi biến thể</AdminButton>}
                  </div>
                </div>
              </div>
            </fieldset>
          </>}
        </div>
        <footer className="product-editor__footer">
          {errors.submit && <p role="alert">{errors.submit}</p>}
          <div>
            <AdminButton disabled={saving} onClick={closeWhenIdle}>Hủy</AdminButton>
            <AdminButton variant={removing ? "danger" : "primary"} type="submit" loading={saving}>
              {removing ? "Xóa biến thể" : mode === "edit" ? "Cập nhật" : "Lưu biến thể"}
            </AdminButton>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
