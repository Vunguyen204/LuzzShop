import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { submitPasswordRecovery } from "../../api/authApi";
import { clearStoreAccount } from "../../components/header/signOut";
import { passwordResetNoticeKey } from "../../config/accountPaths";
import { clearResetToken, readResetToken } from "../../config/resetLink";
import { AuthField } from "../AuthForm";

const emailField = { name: "email", label: "Email", type: "email", icon: "email", autoComplete: "email", required: true };
const passwordField = { name: "password", label: "Mật khẩu mới", type: "password", icon: "password", autoComplete: "new-password", required: true };
const confirmationField = { ...passwordField, name: "confirmPassword", label: "Xác nhận mật khẩu mới" };
const genericNotice = "Nếu email thuộc một tài khoản, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu.";

function RecoveryPage({ reset = false }) {
  const [token] = useState(() => reset ? readResetToken() : null);
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const heading = useRef(null);
  const pending = useRef(null);
  const navigate = useNavigate();
  const fields = reset ? [passwordField, confirmationField] : [emailField];

  useEffect(() => {
    if (reset) clearResetToken();
    heading.current?.focus();
    return () => pending.current?.abort();
  }, [reset]);

  async function submit(event) {
    event.preventDefault();
    if (pending.current || (reset && !token)) return;
    const form = event.currentTarget;
    const { email, password, confirmPassword } = Object.fromEntries(new FormData(form));
    let issue;
    if (!reset && (!email.trim() || form.elements.email.validity.typeMismatch || [...email.trim()].length > 100)) {
      issue = { field: "email", message: "Nhập địa chỉ email hợp lệ." };
    } else if (reset && (!password.trim() || new TextEncoder().encode(password).length > 72)) {
      issue = { field: "password", message: "Nhập mật khẩu mới có tối đa 72 byte UTF-8." };
    } else if (reset && password !== confirmPassword) {
      issue = { field: "confirmPassword", message: "Mật khẩu xác nhận không khớp." };
    }
    if (issue) {
      setFeedback(issue);
      form.elements.namedItem(issue.field)?.focus();
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setFeedback(null);
    try {
      const { ok, data } = await submitPasswordRecovery(reset ? "reset-password" : "forgot-password",
        reset ? { token, new_password: password } : { email: email.trim() }, controller.signal);
      if (controller.signal.aborted) return;
      if (!ok) {
        const field = data.field === "new_password" ? "password" : data.field === "email" ? "email" : undefined;
        setFeedback({ field, error: true, message: data.message || "Không thể xử lý yêu cầu. Vui lòng thử lại." });
        if (field) requestAnimationFrame(() => form.elements.namedItem(field)?.focus());
        return;
      }
      if (!reset) {
        setFeedback({ message: genericNotice });
        return;
      }
      form.reset();
      sessionStorage.setItem(passwordResetNoticeKey, "1");
      clearStoreAccount();
      navigate("/login", { replace: true });
    } catch {
      if (!controller.signal.aborted) setFeedback({ error: true, message: "Không thể kết nối. Vui lòng thử lại." });
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <h1 ref={heading} tabIndex={-1}>{reset ? "Đặt lại mật khẩu" : "Quên mật khẩu"}</h1>
      {reset && !token ? (
        <p className="auth-field-error" role="alert">Liên kết không hợp lệ. <Link to="/forgot-password">Yêu cầu liên kết mới</Link>.</p>
      ) : (
        <>
          <p className="auth-description">{reset ? "Nhập mật khẩu mới cho tài khoản của bạn."
            : "Nhập email liên kết với tài khoản để nhận hướng dẫn đặt lại mật khẩu."}</p>
          <form noValidate onSubmit={submit} aria-busy={busy}>
            <fieldset disabled={busy || (!reset && Boolean(feedback?.message && !feedback.error && !feedback.field))}>
              {fields.map((field) => <AuthField key={field.name} field={field}
                error={feedback?.field === field.name ? feedback.message : undefined}
                onChange={() => { if (feedback?.field) setFeedback(null); }} />)}
              <button className="auth-submit" type="submit">
                {busy ? (reset ? "Đang lưu…" : "Đang gửi…") : reset ? "Lưu mật khẩu mới" : "Gửi hướng dẫn"}
              </button>
            </fieldset>
            {feedback && !feedback.field && <p role={feedback.error ? "alert" : "status"}
              className={feedback.error ? "auth-field-error" : "auth-success"}>{feedback.message}</p>}
          </form>
        </>
      )}
      <p className="auth-note"><Link to="/login">Quay lại đăng nhập</Link></p>
    </>
  );
}

export const ForgotPasswordPage = () => <RecoveryPage />;
export const ResetPasswordPage = () => <RecoveryPage reset />;
