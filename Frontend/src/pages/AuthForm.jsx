import { useRef, useState } from "react";

const icons = {
  email: "M3 5h18v14H3zM3 6l9 7 9-7",
  password: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3",
  name: "M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  phone: "M6 3H3c0 10 8 18 18 18v-3l-5-3-2 2a15 15 0 0 1-7-7l2-2z",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  hide: "M3 3l18 18M10 5a12 12 0 0 1 12 7 16 16 0 0 1-4 4M6 6a16 16 0 0 0-4 6s4 7 10 7a12 12 0 0 0 4-1",
};

const email = { name: "email", label: "Email", type: "email", icon: "email", required: true };
const password = { name: "password", label: "Mật khẩu", type: "password", icon: "password", required: true };

const placeholders = {
  full_name: "Nhập họ và tên",
  email: "Nhập email của bạn",
  phone: "Nhập số điện thoại",
  password: "Nhập mật khẩu",
  confirmPassword: "Nhập lại mật khẩu",
};

function FieldIcon({ name }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>;
}

export function AuthField({ field, error, onChange }) {
  const [visible, setVisible] = useState(false);
  const { name, label, type, icon, required, autoComplete } = field;
  const id = `auth-${name}`;
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
      <div className="auth-input">
        <FieldIcon name={icon} />
        <input id={id} name={name} type={visible ? "text" : type} required={required}
          autoComplete={autoComplete} aria-invalid={error ? true : undefined}
          placeholder={placeholders[name]} aria-describedby={error ? `${id}-error` : undefined}
          onChange={onChange} />
        {type === "password" && (
          <button type="button" onClick={() => setVisible(!visible)}
            aria-label={`${visible ? "Ẩn" : "Hiện"} ${label.toLowerCase()}`}>
            <FieldIcon name={visible ? "hide" : "eye"} />
          </button>
        )}
      </div>
      {error && <small className="auth-field-error" id={`${id}-error`}>{error}</small>}
    </div>
  );
}

export default function AuthForm({ registration = false, onSubmit, notice, children }) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);

  const fields = [
    ...(registration ? [{ name: "full_name", label: "Họ và tên", icon: "name", autoComplete: "name", required: true }] : []),
    { ...email, autoComplete: registration ? "email" : "username" },
    ...(registration ? [{ name: "phone", label: "Số điện thoại", type: "tel", icon: "phone", autoComplete: "tel" }] : []),
    { ...password, autoComplete: registration ? "new-password" : "current-password" },
    ...(registration ? [{ ...password, name: "confirmPassword", label: "Xác nhận mật khẩu", autoComplete: "new-password" }] : []),
  ];

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const issues = {};
    fields.forEach(({ name, label, required }) => {
      const value = name === "password" || name === "confirmPassword" ? data[name] : data[name].trim();
      if (required && !value) issues[name] = `Vui lòng nhập ${label.toLowerCase()}.`;
    });
    if (!issues.email && form.elements.email.validity.typeMismatch) issues.email = "Email không hợp lệ.";
    if (registration && !issues.confirmPassword && data.password !== data.confirmPassword) {
      issues.confirmPassword = "Mật khẩu xác nhận không khớp.";
    }
    setErrors(issues);
    setResult(null);
    const firstError = Object.keys(issues)[0];
    if (firstError) {
      requestAnimationFrame(() => form.elements.namedItem(firstError)?.focus());
      return;
    }

    pending.current = true;
    setBusy(true);
    try {
      const { message, redirect } = await onSubmit(data);
      setResult({ message });
      setTimeout(redirect, 1000);
    } catch (error) {
      setResult({ message: error.response?.data?.message || (registration ? "Đăng ký thất bại." : "Đăng nhập thất bại."), error: true });
      pending.current = false;
      setBusy(false);
    }
  }

  function clearError(event) {
    const { name } = event.target;
    setErrors((current) => ({ ...current, [name]: undefined,
      ...(name === "password" ? { confirmPassword: undefined } : {}) }));
  }

  return (
    <>
      <h1>{registration ? "Tạo tài khoản" : "Chào mừng trở lại!"}</h1>
      <p className="auth-description">{registration ? "Tham gia cùng LuzzShop ngay hôm nay." : "Đăng nhập để tiếp tục mua sắm."}</p>
      {notice && <p className="auth-success" role="status">{notice}</p>}
      <form noValidate onSubmit={submit}>
        <fieldset disabled={busy}>
          {fields.map((field) => <AuthField key={field.name} field={field} error={errors[field.name]} onChange={clearError} />)}
          <button className="auth-submit" type="submit">
            {busy ? (registration ? "Đang đăng ký…" : "Đang đăng nhập…") : (registration ? "Đăng ký" : "Đăng nhập")}
          </button>
        </fieldset>
        {result && <p role={result.error ? "alert" : "status"} className={result.error ? "auth-field-error" : "auth-success"}>{result.message}</p>}
      </form>
      <p className="auth-note">{children}</p>
    </>
  );
}
