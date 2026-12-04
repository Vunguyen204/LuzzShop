import { useEffect, useRef, useState } from "react";
import ProductImage from "../../components/productImage";
import OutlineIcon from "../../components/header/OutlineIcon";
import { productImageSources } from "./productImages";

export default function ProductGallery({ name, variantImage, productImage, discount }) {
  const [selectedImage, setSelectedImage] = useState(null);
  const [failedImages, setFailedImages] = useState([]);
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  const trigger = useRef(null);
  const sources = productImageSources(variantImage, productImage).filter((src) => !failedImages.includes(src));
  const activeImage = sources.includes(selectedImage) ? selectedImage : sources[0];
  const fallbackImage = sources.find((src) => src !== activeImage);

  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = original; };
  }, [open]);

  return (
    <div className="product-images">
      <button type="button" className="main-image" ref={trigger} aria-haspopup="dialog"
        aria-label={`Phóng to ảnh ${name}`} onClick={() => {
          dialog.current.showModal();
          setOpen(true);
        }}>
        {discount !== null && <span className="sale-badge">-{discount}%</span>}
        <ProductImage src={activeImage} secondarySrc={fallbackImage} alt={name} />
        <span className="product-images__zoom"><OutlineIcon name="search" /></span>
      </button>

      {sources.length > 1 && (
        <div className="thumb-list" role="group" aria-label="Chọn ảnh sản phẩm">
          {sources.map((src, index) => (
            <button type="button" key={src} aria-label={`Ảnh ${index + 1} của ${name}`}
              aria-pressed={src === activeImage} onClick={() => setSelectedImage(src)}>
              <img src={src} alt="" onError={() => setFailedImages((failed) => [...failed, src])} />
            </button>
          ))}
        </div>
      )}

      <dialog className="product-lightbox" ref={dialog} aria-label={`Ảnh phóng to của ${name}`}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
          if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
            event.currentTarget.close();
          }
        }}>
        <button type="button" aria-label="Đóng ảnh phóng to" onClick={() => dialog.current.close()}>
          <OutlineIcon name="close" />
        </button>
        {open && <ProductImage src={activeImage} secondarySrc={fallbackImage} alt={name} />}
      </dialog>
    </div>
  );
}
