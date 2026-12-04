import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import ProductFilter from "../../components/productFilter";
import OutlineIcon from "../../components/header/OutlineIcon";

const drawerBreakpoint = "(max-width: 900px)";
const getDrawerMode = () => window.matchMedia(drawerBreakpoint).matches;
function subscribeDrawerMode(notify) {
  const media = window.matchMedia(drawerBreakpoint);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function MobileFilterDialog({ filters, filterCount, clear }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = original; };
  }, [open]);

  return (
    <div className="catalog-filter-panel">
      <button type="button" className="catalog-filter-panel__trigger" ref={trigger} aria-haspopup="dialog"
        aria-expanded={open} aria-controls="catalog-filter-dialog" onClick={() => {
          dialog.current.showModal();
          setOpen(true);
        }}>
        Bộ lọc{filterCount > 0 && <span aria-label={`${filterCount} bộ lọc đang áp dụng`}>{filterCount}</span>}
      </button>
      <dialog className="catalog-filter-dialog" id="catalog-filter-dialog" aria-labelledby="catalog-filter-title"
        ref={dialog} onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }} onClick={(event) => {
          if (event.target === event.currentTarget && event.clientX > event.currentTarget.getBoundingClientRect().right) {
            event.currentTarget.close();
          }
        }}>
        <div className="catalog-filter-dialog__header">
          <h2 id="catalog-filter-title">Bộ lọc{filterCount > 0 && ` (${filterCount})`}</h2>
          <button type="button" aria-label="Đóng bộ lọc" onClick={() => dialog.current.close()}>
            <OutlineIcon name="close" />
          </button>
        </div>
        <div className="catalog-filter-dialog__body">{filters}</div>
        <div className="catalog-filter-dialog__footer">
          <button type="button" onClick={clear} disabled={!filterCount}>Xóa bộ lọc</button>
          <button type="button" onClick={() => dialog.current.close()}>Xem sản phẩm</button>
        </div>
      </dialog>
    </div>
  );
}

export default function CatalogFilterPanel({ filterProps, filterCount, clear, optionsError, retryOptions }) {
  const isDrawer = useSyncExternalStore(subscribeDrawerMode, getDrawerMode, () => false);
  const filters = (
    <>
      {optionsError && <p role="alert">Không tải được bộ lọc. <button type="button" onClick={retryOptions}>Thử lại</button></p>}
      <ProductFilter {...filterProps} />
    </>
  );
  return isDrawer
    ? <MobileFilterDialog filters={filters} filterCount={filterCount} clear={clear} />
    : <div className="catalog-sidebar">{filters}</div>;
}
