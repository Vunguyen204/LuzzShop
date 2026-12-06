import { useEffect, useRef, useState } from "react";
import axios from "axios";
import AdminButton from "../../components/adminButton";
import { apiUrl } from "../../config/api";

export default function LockAccountModal({ user, opener, onClose, onSaved }) {
  const dialog = useRef(null);
  const pending = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = !user.is_locked;
  const action = locked ? "Khóa" : "Mở khóa";
  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    return () => {
      pending.current?.abort();
      modal.close();
      opener.focus({ preventScroll: true });
    };
  }, [opener]);

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const { data } = await axios.put(apiUrl(`/api/users/${user.user_id}/lock-status`),
        { is_locked: locked }, { signal: controller.signal });
      if (controller.signal.aborted) return;
      onSaved(data.is_locked);
      onClose();
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.response?.data?.message || "Không thể cập nhật trạng thái tài khoản.");
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <dialog ref={dialog} className="admin-modal__content product-editor user-editor-confirm"
    aria-labelledby="account-lock-title" onCancel={(event) => { event.preventDefault(); if (!pending.current) onClose(); }}>
    <form onSubmit={submit}>
      <header className="admin-modal__header product-editor__header"><h3 id="account-lock-title">{action} tài khoản?</h3></header>
      <div className="product-editor__body">
        <p>{user.full_name || user.email}</p>
        <p>{locked ? "Các phiên hiện tại sẽ mất hiệu lực." : "Khách hàng có thể đăng nhập lại."}</p>
        {error && <p role="alert">{error}</p>}
      </div>
      <footer className="admin-modal__footer product-editor__footer">
        <AdminButton disabled={busy} onClick={onClose}>Hủy</AdminButton>
        <AdminButton type="submit" variant={locked ? "danger" : "primary"} loading={busy} disabled={busy}>Xác nhận {action.toLowerCase()}</AdminButton>
      </footer>
    </form>
  </dialog>;
}
