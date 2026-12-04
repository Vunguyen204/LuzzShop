import { useEffect, useRef } from "react";
import AdminButton from "../../components/adminButton";
import "../adminProductPage/productForm.scss";

export default function PaddleDialog({ title, onClose, busy, onSubmit, children }) {
  const modal = useRef(null);
  const heading = useRef(null);
  useEffect(() => {
    const dialog = modal.current;
    const opener = document.activeElement;
    dialog.showModal();
    heading.current.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  function trap(event) {
    if (event.key !== "Tab") return;
    const controls = [...event.currentTarget.querySelectorAll("button,input,select,textarea")].filter((node) => !node.matches(":disabled"));
    const first = controls[0];
    const last = controls.at(-1);
    if ((event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) ||
        (!event.shiftKey && document.activeElement === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }
  return <dialog ref={modal} className="admin-modal__content product-editor paddle-source-modal" aria-labelledby="source-title"
    onKeyDown={trap} onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={(event) => { if (!busy && event.target === event.currentTarget) onClose(); }}>
    <form onSubmit={onSubmit} aria-busy={busy}>
      <header className="admin-modal__header product-editor__header">
        <h3 id="source-title" ref={heading} tabIndex={-1}>{title}</h3>
        <AdminButton iconOnly icon="fa-xmark" variant="ghost" aria-label="Đóng biểu mẫu" onClick={onClose} disabled={busy} />
      </header>
      {children}
    </form>
  </dialog>;
}
