import { useLayoutEffect } from "react";
import { clearFloatingBottom } from "./floatingPlacement";

const controlsSelector = "a[href], button, input, select, textarea, summary";
// The existing Back to Top button is 40 px high and sits 12 px above the launcher.
const backToTopSpace = 52;

export function usePurchaseClearance(widgetRef, locationKey, enabled) {
  useLayoutEffect(() => {
    const widget = widgetRef.current;
    const main = document.querySelector(".main-content");
    if (!enabled || !widget || !main) return;

    const root = document.documentElement;
    const compact = window.matchMedia("(max-width: 980px)");
    const viewport = window.visualViewport;
    let frame = 0;
    let lift = 0;
    let inFlow = false;

    function place(nextLift, inline) {
      if (lift === nextLift && inFlow === inline) return;
      lift = nextLift;
      inFlow = inline;
      if (lift) root.style.setProperty("--chat-purchase-lift", `${lift}px`);
      else root.style.removeProperty("--chat-purchase-lift");
      root.toggleAttribute("data-chat-inline", inline);
    }

    function update() {
      frame = 0;
      const page = compact.matches && main.querySelector("[data-purchase-page]");
      if (!page) {
        place(0, false);
        return;
      }
      const rect = widget.getBoundingClientRect();
      const style = getComputedStyle(widget);
      const right = root.clientWidth - Number.parseFloat(style.right);
      const inset = Number.parseFloat(style.bottom) - lift;
      const viewportTop = viewport?.offsetTop ?? 0;
      const bottom = Math.min(window.innerHeight, viewportTop + (viewport?.height ?? window.innerHeight)) - inset;
      const defaultBottom = window.innerHeight - inset;
      const stickyBottom = document.querySelector(".store-header__compact")?.getBoundingClientRect().bottom ?? 0;
      const controls = Array.from(page.querySelectorAll(controlsSelector), (node) => node.getBoundingClientRect());
      const safeBottom = clearFloatingBottom(
        { left: right - rect.width, right, bottom, height: rect.height + backToTopSpace },
        controls,
        Math.max(viewportTop, stickyBottom),
      );
      place(safeBottom === null ? 0 : Math.ceil(defaultBottom - safeBottom), safeBottom === null);
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const observer = new ResizeObserver(schedule);
    observer.observe(main);
    observer.observe(widget);
    const content = new MutationObserver(schedule);
    content.observe(main, { childList: true, subtree: true });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    update();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      content.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      place(0, false);
    };
  }, [widgetRef, locationKey, enabled]);
}
