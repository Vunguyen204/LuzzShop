import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login } from "../../api/authApi";
import { passwordChangedNoticeKey, passwordResetNoticeKey } from "../../config/accountPaths";
import AuthForm from "../AuthForm";

export default function LoginPage() {
  const navigate = useNavigate();
  const [passwordChanged] = useState(() => sessionStorage.getItem(passwordChangedNoticeKey) === "1");
  const [passwordReset] = useState(() => sessionStorage.getItem(passwordResetNoticeKey) === "1");
  useEffect(() => {
    sessionStorage.removeItem(passwordChangedNoticeKey);
    sessionStorage.removeItem(passwordResetNoticeKey);
  }, []);

  async function submit({ email, password }) {
    const res = await login({ email, password });
    localStorage.setItem("token", res.data.token);
    localStorage.setItem("user", JSON.stringify(res.data.user));
    window.dispatchEvent(new Event("authUpdated"));

    return {
      message: "Đăng nhập thành công.",
      redirect: () => {
        navigate(Number(res.data.user?.role_id) === 1 ? "/admin/paddle-specs" : "/");
        window.location.reload();
      },
    };
  }

  return (
    <AuthForm onSubmit={submit} notice={passwordReset ? "Đã đặt lại mật khẩu. Vui lòng đăng nhập."
      : passwordChanged ? "Đã đổi mật khẩu. Vui lòng đăng nhập lại." : undefined}>
      <Link to="/forgot-password">Quên mật khẩu?</Link>
      <span className="auth-login-register">Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link></span>
    </AuthForm>
  );
}
