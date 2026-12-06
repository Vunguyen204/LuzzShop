import { useRef, useState } from "react";
import axios from "axios";
import { Navigate, useLocation } from "react-router-dom";
import OrderHistory from "./OrderHistory";
import Breadcrumb from "../../components/breadcrumb";
import { useStoreAccount } from "../../components/header/useStoreAccount";
import { apiUrl } from "../../config/api";
import AccountSidebar from "./AccountSidebar";
import ChangePassword from "./ChangePassword";
import AddressBook from "./AddressBook";

const fields = [
  ["full_name", "Họ và tên", "text", "name"],
  ["phone", "Số điện thoại", "tel", "tel"],
  ["address", "Địa chỉ hồ sơ", "textarea", "street-address"],
];

function PersonalInformation({ user }) {
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const pending = useRef(false);
  const editButton = useRef(null);
  const saved = { full_name: user.full_name || user.name || "", phone: user.phone || "", address: user.address || "" };

  function finishEditing() {
    setDraft(null);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  async function save(event) {
    event.preventDefault();
    if (!draft || pending.current) return;
    const data = { full_name: draft.full_name.trim(), phone: draft.phone.trim(), address: draft.address.trim() };
    if (!data.full_name) {
      setFeedback({ field: "full_name", message: "Vui lòng nhập họ và tên." });
      event.currentTarget.elements.full_name.focus();
      return;
    }
    pending.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const token = localStorage.getItem("token");
      await axios.put(apiUrl(`/api/users/${user.user_id}`), data);
      if (localStorage.getItem("token") !== token) return;
      localStorage.setItem("user", JSON.stringify({ ...user, ...data }));
      window.dispatchEvent(new Event("authUpdated"));
      setFeedback({ message: "Cập nhật thông tin thành công." });
      finishEditing();
    } catch (error) {
      setFeedback({ error: true, message: error.response?.data?.message || "Cập nhật thông tin thất bại." });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function startEditing() {
    setFeedback(null);
    setDraft(saved);
    requestAnimationFrame(() => document.getElementById("profile-full_name")?.focus());
  }

  const visibleFields = user.email ? [fields[0], ["email", "Email", "email", "email"], ...fields.slice(1)] : fields;
  return (
    <section className="customer-info" aria-labelledby="personal-heading">
      <h2 id="personal-heading">Thông tin cá nhân</h2>
      <p className="profile-description">Quản lý thông tin tài khoản của bạn</p>
      {draft ? (
        <form onSubmit={save} noValidate>
          <fieldset disabled={busy}>
            {visibleFields.map(([name, label, type, autoComplete]) => {
              const id = `profile-${name}`;
              const invalid = feedback?.field === name;
              const props = {
                id, name, autoComplete,
                value: name === "email" ? user.email : draft[name],
                readOnly: name === "email",
                required: name === "full_name",
                "aria-invalid": invalid || undefined,
                "aria-describedby": invalid ? "profile-name-error" : undefined,
                onChange: name === "email" ? undefined : (event) => {
                  setDraft({ ...draft, [name]: event.target.value });
                  if (invalid) setFeedback(null);
                },
              };
              return (
                <div className="profile-field" key={name}>
                  <label htmlFor={id}>{label}{props.required && <span aria-hidden="true"> *</span>}</label>
                  {type === "textarea" ? <textarea {...props} rows={2} /> : <input {...props} type={type} />}
                  {invalid && <p className="profile-error" id="profile-name-error" role="alert">{feedback.message}</p>}
                </div>
              );
            })}
            <div className="profile-actions">
              <button className="profile-primary" type="submit" aria-busy={busy}>{busy ? "Đang lưu…" : "Lưu thông tin"}</button>
              <button type="button" onClick={() => { setFeedback(null); finishEditing(); }}>Hủy</button>
            </div>
          </fieldset>
        </form>
      ) : (
        <>
          <dl className="profile-data">
            {visibleFields.map(([name, label]) => (
              <div key={name}><dt>{label}</dt><dd>{(name === "email" ? user.email : saved[name]) || "Chưa cập nhật"}</dd></div>
            ))}
          </dl>
          <button className="profile-primary" ref={editButton} type="button" onClick={startEditing}>Chỉnh sửa thông tin</button>
        </>
      )}
      {feedback && !feedback.field && (
        <p className={feedback.error ? "profile-error" : "profile-success"} role={feedback.error ? "alert" : "status"}>{feedback.message}</p>
      )}
    </section>
  );
}

export default function ProfilePage() {
  const user = useStoreAccount();
  const requestedSection = new URLSearchParams(useLocation().search).get("section");
  const section = ["orders", "password", "addresses"].includes(requestedSection) ? requestedSection : "personal";

  if (!user?.user_id) return <Navigate to="/login" replace />;
  return (
    <div className="profile-page">
      <Breadcrumb items={[{ label: "Tài khoản của tôi" }]} />
      <div className="profile-container">
        <h1>Tài khoản của tôi</h1>
        <div className="profile-content" key={user.user_id}>
          <AccountSidebar user={user} section={section} />
          {section === "personal" && <PersonalInformation user={user} />}
          {section === "password" && <ChangePassword />}
          {section === "addresses" && <AddressBook user={user} />}
          <OrderHistory user={user} active={section === "orders"} />
        </div>
      </div>
    </div>
  );
}
