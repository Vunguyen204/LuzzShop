import { Link, useNavigate } from "react-router-dom";
import { login } from "../../api/authApi";
import AuthForm from "../AuthForm";

export default function LoginPage() {
  const navigate = useNavigate();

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
    <AuthForm onSubmit={submit}>Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link></AuthForm>
  );
}
