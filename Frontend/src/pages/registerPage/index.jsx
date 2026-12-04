import { Link, useNavigate } from "react-router-dom";
import { register } from "../../api/authApi";
import AuthForm from "../AuthForm";

export default function RegisterPage() {
  const navigate = useNavigate();

  async function submit({ full_name, email, phone, password }) {
    const res = await register({ full_name, email, phone, password });
    return {
      message: res.data.message || "Tạo tài khoản thành công.",
      redirect: () => {
        navigate("/login");
        window.location.reload();
      },
    };
  }

  return (
    <AuthForm registration onSubmit={submit}>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></AuthForm>
  );
}
