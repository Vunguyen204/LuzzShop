import { useEffect, useRef, useState } from "react";
import { changePassword } from "../../api/authApi";
import { clearStoreAccount } from "../../components/header/signOut";
import { passwordChangedNoticeKey } from "../../config/accountPaths";

const fields = [
  ["current_password", "Mật khẩu hiện tại", "current-password"],
  ["new_password", "Mật khẩu mới", "new-password"],
  ["confirmation", "Xác nhận mật khẩu mới", "new-password"],
];

function PasswordField({ name, label, autoComplete, error }) {
  const [visible, setVisible] = useState(false);
  const id = `profile-${name}`;
  return (
    <div className="profile-field">
      <label htmlFor={id}>{label}</label>
      <div className="profile-password-control">
        <input id={id} name={name} type={visible ? "text" : "password"} required autoComplete={autoComplete}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
        <button type="button" aria-label={`${visible ? "Ẩn" : "Hiện"} ${label.toLowerCase()}`}
          onClick={() => setVisible((value) => !value)}>
          <i className={`fa-solid ${visible ? "fa-eye-slash" : "fa-eye"}`} aria-hidden="true" />
        </button>
      </div>
      {error && <p id={`${id}-error`} className="profile-error" role="alert">{error}</p>}
    </div>
  );
}

export default function ChangePassword() {
  const pending = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const current = values.get("current_password");
    const next = values.get("new_password");
    const confirm = values.get("confirmation");
    const bytes = (value) => new TextEncoder().encode(value).length;
    let issue;
    if (!current || bytes(current) > 4096) {
      issue = { field: "current_password", message: "Nhập mật khẩu hiện tại hợp lệ." };
    } else if (!next.trim() || bytes(next) > 72 || next === current) {
      issue = { field: "new_password", message: "Nhập mật khẩu khác mật khẩu hiện tại, tối đa 72 byte UTF-8." };
    } else if (next !== confirm) {
      issue = { field: "confirmation", message: "Mật khẩu xác nhận không khớp." };
    }
    if (issue) {
      setError(issue);
      form.elements[issue.field].focus();
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    const token = localStorage.getItem("token");
    setError(null);
    setBusy(true);
    try {
      await changePassword({ current_password: current, new_password: next }, controller.signal);
      if (controller.signal.aborted || localStorage.getItem("token") !== token) return;
      form.reset();
      sessionStorage.setItem(passwordChangedNoticeKey, "1");
      clearStoreAccount();
      window.location.replace("/login");
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.response?.data || { message: "Không thể đổi mật khẩu. Vui lòng thử lại." });
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <section className="customer-info" aria-labelledby="change-password-heading">
      <h2 id="change-password-heading">Đổi mật khẩu</h2>
      <p className="profile-description">Bạn sẽ cần đăng nhập lại trên các thiết bị sau khi đổi mật khẩu.</p>
      <form onSubmit={submit} aria-busy={busy} noValidate>
        <fieldset disabled={busy}>
          {fields.map(([name, label, autoComplete]) => <PasswordField key={name} name={name} label={label}
            autoComplete={autoComplete} error={error?.field === name ? error.message : undefined} />)}
          {error && !error.field && <p className="profile-error" role="alert">{error.message}</p>}
          <div className="profile-actions">
            <button className="profile-primary" type="submit">{busy ? "Đang đổi mật khẩu…" : "Đổi mật khẩu"}</button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
