import { useEffect, useState } from "react";
import "./style.scss";

function ScrollTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const toggleVisible = () => {
      setVisible(window.scrollY > 300);
    };

    window.addEventListener("scroll", toggleVisible);

    return () => {
      window.removeEventListener("scroll", toggleVisible);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    visible && (
      <button
        className="scroll-top-btn"
        onClick={scrollToTop}
        aria-label="Cuộn lên đầu trang"
      >
        <i className="fa-solid fa-arrow-up" aria-hidden="true" />
      </button>
    )
  );
}

export default ScrollTopButton;
