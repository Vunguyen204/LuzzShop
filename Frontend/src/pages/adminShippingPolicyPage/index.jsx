import { useEffect, useRef, useState } from "react";
import http from "../../api/http";
import { apiUrl } from "../../config/api";
import AdminButton from "../../components/adminButton";
import { shippingMoney } from "../checkOutPage/shippingQuote";
import { policyDraft, policyErrors } from "./shippingPolicyForm";
import "./style.scss";

const endpoint = apiUrl("/api/admin/shipping-policy");
const fields = [["flat_fee", "Phí vận chuyển tiêu chuẩn"], ["free_shipping_threshold", "Ngưỡng miễn phí"]];
const wholeVnd = new Intl.NumberFormat("vi-VN");

function DisablePolicyDialog({ onCancel, onConfirm }) {
  const dialog = useRef(null);
  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    return () => modal.close();
  }, []);
  return <dialog ref={dialog} className="shipping-policy__dialog" aria-labelledby="shipping-disable-title"
    onCancel={(event) => { event.preventDefault(); onCancel(); }}>
    <h3 id="shipping-disable-title">Tạm ngừng nhận đơn mới?</h3>
    <p>Khách hàng sẽ không thể đặt đơn mới cho đến khi bạn bật lại chính sách vận chuyển.</p>
    <div className="shipping-policy__actions">
      <AdminButton onClick={onCancel} autoFocus>Giữ chính sách hoạt động</AdminButton>
      <AdminButton variant="danger" onClick={onConfirm}>Xác nhận tạm ngừng</AdminButton>
    </div>
  </dialog>;
}

export default function AdminShippingPolicyPage() {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [validated, setValidated] = useState(false);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState(null);
  const [conflict, setConflict] = useState(null);
  const pending = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const { data } = await http.get(endpoint, { signal });
        if (signal.aborted) return;
        setLoaded({ attempt, policy: data });
        setDraft(policyDraft(data));
      } catch (error) {
        if (!signal.aborted) setLoaded({ attempt, error: error.response?.data?.message || "Không thể tải chính sách." });
      }
    }
    load();
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, [attempt]);

  const current = loaded?.attempt === attempt ? loaded : null;
  const saved = current?.policy;
  const errors = draft ? policyErrors(draft) : {};
  const dirty = saved && draft && Object.entries(policyDraft(saved)).some(([key, value]) => draft[key] !== value);

  function restore(policy) {
    setDraft(policyDraft(policy));
    setValidated(false);
    setMessage(null);
  }

  async function save() {
    if (!saved || !draft || pending.current || conflict || Object.keys(errors).length) return;
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    setConfirm(false);
    setSaving(true);
    setMessage(null);
    try {
      const { data } = await http.put(endpoint, {
        flat_fee: Number(draft.flat_fee),
        free_shipping_threshold: Number(draft.free_shipping_threshold),
        is_active: draft.is_active,
        expected_version: saved.version,
      }, { signal });
      if (signal.aborted) return;
      setLoaded({ attempt, policy: data });
      restore(data);
      setMessage({ text: "Đã lưu chính sách vận chuyển." });
    } catch (error) {
      if (signal.aborted) return;
      const { status, data } = error.response ?? {};
      if (status === 409 && data?.policy) setConflict(data.policy);
      else setMessage({ error: true, text: data?.message || "Không thể lưu chính sách. Vui lòng thử lại." });
    } finally {
      pending.current = null;
      if (!signal.aborted) setSaving(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    setValidated(true);
    const [firstError] = Object.keys(errors);
    if (firstError) return event.currentTarget.elements.namedItem(firstError)?.focus();
    if (!dirty || saving || conflict) return;
    if (saved.is_active && !draft.is_active) setConfirm(true);
    else save();
  }

  return <section className="shipping-policy" aria-labelledby="shipping-policy-title">
    <header className="shipping-policy__heading">
      <h2 id="shipping-policy-title">Phí vận chuyển</h2>
      <p>Thiết lập phí giao hàng và ngưỡng miễn phí cho các đơn mới trong nội địa Việt Nam.</p>
    </header>
    {!current && <p role="status">Đang tải chính sách vận chuyển…</p>}
    {current?.error && <div className="shipping-policy__panel">
      <p role="alert">{current.error}</p>
      <AdminButton onClick={() => setAttempt(attempt + 1)}>Thử lại</AdminButton>
    </div>}
    {saved && draft && <form className="shipping-policy__panel" noValidate onSubmit={submit}>
      <fieldset disabled={saving}>
        <legend>Chính sách hiện hành</legend>
        <div className="shipping-policy__fields">
          {fields.map(([name, label]) => <label key={name}>
            <span>{label}</span>
            <span className="shipping-policy__input">
              <input name={name} type="text" inputMode="numeric"
                value={editing !== name && !errors[name] ? wholeVnd.format(Number(draft[name])) : draft[name]}
                aria-invalid={validated && Boolean(errors[name])} aria-describedby={validated && errors[name] ? `policy-${name}-error` : undefined}
                onFocus={() => setEditing(name)} onBlur={() => setEditing(null)}
                onChange={(event) => setDraft({ ...draft, [name]: event.target.value })} />
              <span>VNĐ</span>
            </span>
            {validated && errors[name] && <small id={`policy-${name}-error`} className="shipping-policy__error">{errors[name]}</small>}
          </label>)}
        </div>
        <label className="shipping-policy__status">
          <input type="checkbox" checked={draft.is_active} onChange={(event) => setDraft({ ...draft, is_active: event.target.checked })} />
          <span>Áp dụng chính sách và nhận đơn mới</span>
        </label>
        {!draft.is_active && <p className="shipping-policy__warning">Tắt chính sách sẽ tạm ngừng nhận đơn mới.</p>}
      </fieldset>
      {conflict && <div className="shipping-policy__warning">
        <p role="alert">Chính sách đã được cập nhật. Xem cấu hình mới nhất trước khi sửa tiếp.</p>
        <p>Phí {shippingMoney(conflict.flat_fee)} · Miễn phí từ {shippingMoney(conflict.free_shipping_threshold)}
          {conflict.is_active ? " · Đang áp dụng" : " · Đã tắt"}</p>
        <AdminButton onClick={() => {
          setLoaded({ attempt, policy: conflict });
          restore(conflict);
          setConflict(null);
        }}>Dùng cấu hình mới nhất</AdminButton>
      </div>}
      {message && <p className={message.error ? "shipping-policy__error" : undefined}
        role={message.error ? "alert" : "status"}>{message.text}</p>}
      <div className="shipping-policy__actions">
        <AdminButton disabled={!dirty || saving || Boolean(conflict)} onClick={() => restore(saved)}>Hủy thay đổi</AdminButton>
        <AdminButton variant="primary" type="submit" disabled={!dirty || Boolean(conflict)} loading={saving}>Lưu chính sách</AdminButton>
      </div>
    </form>}
    {confirm && <DisablePolicyDialog onCancel={() => setConfirm(false)} onConfirm={save} />}
  </section>;
}
