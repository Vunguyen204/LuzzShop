import { useEffect, useRef, useState } from "react";
import { addressFields, addressLimit, recipientFrom, useAddressBook, writeAddress } from "../../api/addressBook";
import { shippingErrors } from "../checkoutPage/shippingValidation";

export default function AddressBook({ user }) {
  const book = useAddressBook();
  const [editor, setEditor] = useState(null);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [remove, setRemove] = useState(null);
  const heading = useRef(null);
  const dialog = useRef(null);
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => { if (remove) dialog.current.showModal(); }, [remove]);

  function edit(entry) {
    setErrors({});
    setNotice(null);
    setEditor({ entry, values: recipientFrom(entry ?? (book.items.length ? null : user)) });
    requestAnimationFrame(() => document.getElementById("address-full_name")?.focus());
  }

  async function mutate(method, entry, data) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setNotice(null);
    try {
      await writeAddress(method, entry, data, controller.signal);
      if (controller.signal.aborted) return;
      setEditor(null);
      if (method === "delete") dialog.current.close();
      book.refresh();
      setNotice({ message: method === "delete" ? "Đã xóa địa chỉ." : method === "put" ? "Đã đặt địa chỉ mặc định." : "Đã lưu địa chỉ." });
      requestAnimationFrame(() => heading.current?.focus());
    } catch (error) {
      if (controller.signal.aborted) return;
      const failure = error.response?.data;
      if (method === "post" || method === "patch") {
        if (addressFields.some(([field]) => field === failure?.field)) {
          setErrors({ [failure.field]: failure.message });
          requestAnimationFrame(() => document.getElementById(`address-${failure.field}`)?.focus());
          return;
        }
      }
      setNotice({ error: true, message: failure?.message || "Không thể cập nhật địa chỉ. Vui lòng thử lại." });
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    if (pending.current) return;
    const issues = shippingErrors({ ...editor.values, note: "" });
    setErrors(issues);
    const [field] = Object.keys(issues);
    if (field) return event.currentTarget.elements.namedItem(field)?.focus();
    return mutate(editor.entry ? "patch" : "post", editor.entry, editor.values);
  }

  const status = notice && <p role={notice.error ? "alert" : "status"}
    className={notice.error ? "profile-error" : "profile-success"}>{notice.message}</p>;

  return (
    <section className="customer-info address-book" aria-labelledby="address-book-heading">
      <h2 id="address-book-heading" tabIndex={-1} ref={heading}>Sổ địa chỉ</h2>
      {book.loading && <p role="status">Đang tải sổ địa chỉ…</p>}
      {book.error && <p role="alert">Không thể tải sổ địa chỉ. <button type="button" onClick={book.refresh}>Thử lại</button></p>}
      {!book.loading && !book.error && <>
        <p>{book.items.length} / {addressLimit} địa chỉ</p>
        {!book.items.length && <p>Chưa có địa chỉ đã lưu.</p>}
        <ul className="address-book__list">
          {book.items.map((entry) => <li key={entry.address_id}>
            <div className="address-book__name"><strong>{entry.full_name}</strong>
              {Boolean(entry.is_default) && <span>Mặc định</span>}</div>
            <p>{entry.phone}</p><p>{entry.address}</p>
            <div className="profile-actions">
              <button type="button" disabled={busy || Boolean(editor)} onClick={() => edit(entry)}>Sửa</button>
              {!entry.is_default && <button type="button" disabled={busy || Boolean(editor)}
                onClick={() => mutate("put", entry)}>Đặt mặc định</button>}
              <button type="button" disabled={busy || Boolean(editor)} onClick={() => {
                setNotice(null); setRemove(entry);
              }}>Xóa</button>
            </div>
          </li>)}
        </ul>
        {!editor && <button type="button" className="profile-primary" onClick={() => edit(null)}
          disabled={busy || book.items.length >= addressLimit}>Thêm địa chỉ</button>}
      </>}
      {editor && <form onSubmit={save} noValidate aria-busy={busy} className="address-book__editor">
        <h3>{editor.entry ? "Sửa địa chỉ" : "Thêm địa chỉ"}</h3>
        <fieldset disabled={busy}>
          {addressFields.map(([name, label, type, autoComplete]) => {
            const Control = type === "textarea" ? "textarea" : "input";
            return <div className="profile-field" key={name}>
              <label htmlFor={`address-${name}`}>{label}</label>
              <Control id={`address-${name}`} name={name} type={type === "textarea" ? undefined : type}
                autoComplete={autoComplete} required value={editor.values[name]} aria-invalid={Boolean(errors[name])}
                aria-describedby={errors[name] ? `address-${name}-error` : undefined}
                onChange={(event) => {
                  setEditor({ ...editor, values: { ...editor.values, [name]: event.target.value } });
                  setErrors({ ...errors, [name]: undefined });
                }} />
              {errors[name] && <p className="profile-error" id={`address-${name}-error`}>{errors[name]}</p>}
            </div>;
          })}
          <div className="profile-actions">
            <button className="profile-primary" type="submit">{busy ? "Đang lưu…" : "Lưu địa chỉ"}</button>
            <button type="button" onClick={() => { setEditor(null); setNotice(null); heading.current.focus(); }}>Hủy</button>
          </div>
        </fieldset>
      </form>}
      {!remove && status}
      <dialog ref={dialog} className="address-book__dialog" aria-labelledby="address-delete-heading"
        onCancel={(event) => { if (pending.current) event.preventDefault(); }}
        onClose={() => { setRemove(null); setNotice((current) => current?.error ? null : current); }}>
        {remove && <>
          <h3 id="address-delete-heading">Xóa địa chỉ này?</h3><p>{remove.address}</p>
          {status}
          <div className="profile-actions">
            <button type="button" disabled={busy} onClick={() => dialog.current.close()}>Hủy</button>
            <button type="button" disabled={busy} onClick={() => mutate("delete", remove)}>{busy ? "Đang xóa…" : "Xác nhận xóa"}</button>
          </div>
        </>}
      </dialog>
    </section>
  );
}
