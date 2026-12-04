import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { useParentCategories } from "../../config/parentCategories";
import { categoryPath } from "../header/navigation.js";
import { canAutoplay, heroSlides, HERO_INTERVAL_MS, swipeDirection, wrapSlide } from "./slides.js";
import "./style.scss";

const getReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const subscribeMotion = (notify) => {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

export default function Banner() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = useSyncExternalStore(subscribeMotion, getReducedMotion);
  const start = useRef(null);
  const paddle = useParentCategories().find((category) => /^vợt(?:\s|$)/iu.test(category.category_name));
  const playing = canAutoplay({ paused, hovered, focused, reducedMotion });
  const count = heroSlides.length;
  const step = (amount) => setCurrent((index) => wrapSlide(index + amount, count));

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setCurrent((index) => wrapSlide(index + 1, count)), HERO_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [playing, count, current]);

  const handleKey = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowRight" ? 1 : -1);
  };

  return (
    <section className="hero-slider" aria-label="Bộ sưu tập LuzzShop" aria-roledescription="băng chuyền"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      onKeyDown={handleKey}
      onTouchStart={(event) => {
        start.current = event.touches.length === 1 ? event.touches[0] : null;
      }}
      onTouchCancel={() => { start.current = null; }}
      onTouchEnd={(event) => {
        if (!start.current || !event.changedTouches.length) return;
        const direction = swipeDirection(start.current, event.changedTouches[0]);
        start.current = null;
        if (direction) step(direction);
      }}>
      <div className="hero-slider__slides" aria-live={playing ? "off" : "polite"}>
        {heroSlides.map((slide, index) => {
          const active = index === current;
          const Heading = index === 0 ? "h1" : "h2";
          return (
            <div key={slide.id} className={`hero-slider__slide hero-slider__slide--${slide.id}`}
              aria-hidden={!active} inert={!active || undefined} data-active={active}
              role="group" aria-roledescription="slide" aria-label={`${index + 1} / ${count}`}>
              <div className="hero-slider__art" aria-hidden="true">
                {active && slide.image && <img src={slide.image} alt="" fetchPriority={index === 0 ? "high" : undefined}
                  onError={(event) => { event.currentTarget.hidden = true; }} />}
                {!slide.image && <span className="hero-slider__court" />}
              </div>
              <div className="hero-slider__inner">
                <div className="hero-slider__copy">
                  <p className="hero-slider__label">{slide.label}</p>
                  <Heading>{slide.title.map((line) => <span key={line}>{line}</span>)}</Heading>
                  <p className="hero-slider__description">{slide.description}</p>
                  <div className="hero-slider__actions">
                    {slide.ctas.map(({ label, to, category }, ctaIndex) => (
                      <Link key={label} data-variant={ctaIndex === 0 ? "primary" : "secondary"}
                        to={category === "paddle" && paddle ? categoryPath(paddle.slug) : to}>{label}</Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="hero-slider__controls">
        <button type="button" onClick={() => step(-1)} aria-label="Banner trước">
          <i className="fa-solid fa-chevron-left" aria-hidden="true" />
        </button>
        <div className="hero-slider__indicators" aria-label="Chọn banner" role="group">
          {heroSlides.map((slide, index) => (
            <button key={slide.id} type="button" aria-label={`Banner ${index + 1} – ${slide.label}`}
              aria-current={index === current ? "true" : undefined} onClick={() => setCurrent(index)}>
              <span aria-hidden="true" />
            </button>
          ))}
        </div>
        <button type="button" onClick={() => step(1)} aria-label="Banner sau">
          <i className="fa-solid fa-chevron-right" aria-hidden="true" />
        </button>
        <button type="button" disabled={reducedMotion} onClick={() => setPaused((value) => !value)}
          aria-label={paused || reducedMotion ? "Bật tự động chuyển banner" : "Tạm dừng tự động chuyển banner"}>
          <i className={`fa-solid fa-${paused || reducedMotion ? "play" : "pause"}`} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
