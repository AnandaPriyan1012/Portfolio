import { useLayoutEffect, useRef } from "react";

const entrance = "[data-gallery-enter]";
const easeOut = "cubic-bezier(.18,.68,.22,1)";
type Device = Navigator & { connection?: EventTarget & { saveData?: boolean }; deviceMemory?: number };

/** The AP stage owns route timing. This layer dissolves its last black frame
 * into the artwork and develops each new editorial spread once, on sight. */
export default function GalleryMotion() {
  const veil = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const surface = veil.current;
    if (!surface || !surface.animate || !("IntersectionObserver" in window)) return;
    const root = document.documentElement;
    const media = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
    const device = navigator as Device;
    const events = new AbortController();
    const { signal } = events;
    const played = new WeakSet<Element>();
    const running = new Map<Element, Animation>();
    let observer: IntersectionObserver | undefined;
    let handoff: Animation | undefined;
    let skip = false;
    let historyPath: string | null = null;

    function enabled() {
      return !media.matches && root.dataset.motion !== "off" && !document.hidden &&
        !device.connection?.saveData && !(device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 2) &&
        !(device.deviceMemory && device.deviceMemory <= 2);
    }
    function stop() {
      observer?.disconnect();
      observer = undefined;
      handoff?.cancel();
      for (const animation of running.values()) animation.cancel();
      running.clear();
    }
    function register(skipVisible: boolean) {
      if (!enabled() || root.dataset.opening === "active") return;
      const targets = document.querySelectorAll<HTMLElement>("main " + entrance);
      if (!targets.length) return;
      observer?.disconnect();
      observer = new IntersectionObserver((entries, currentObserver) => {
        if (currentObserver !== observer || root.dataset.opening === "active") return;
        let index = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting || !enabled()) continue;
          const target = entry.target;
          currentObserver.unobserve(target);
          if (played.has(target) || target.contains(document.activeElement)) continue;
          played.add(target);
          const plate = target.getAttribute("data-gallery-enter") === "plate";
          const animation = target.animate(plate ? [
            { clipPath: "inset(0% 0% 7% 0%)", opacity: .76 },
            { clipPath: "inset(0% 0% 0% 0%)", opacity: 1 },
          ] : [
            { translate: "0 14px", opacity: .7 },
            { translate: "0 0", opacity: 1 },
          ], { duration: plate ? 800 : 670, delay: Math.min(index++, 2) * 55, easing: easeOut, fill: "backwards" });
          animation.id = plate ? "gallery-plate" : "gallery-type";
          running.set(target, animation);
          animation.onfinish = () => running.delete(target);
        }
      }, { threshold: 0, rootMargin: "0px 0px -3% 0px" });
      for (const target of targets) {
        if (played.has(target)) continue;
        if (skipVisible) {
          const box = target.getBoundingClientRect();
          if (box.height > 0 && box.top < innerHeight && box.bottom > 0) {
            played.add(target);
            continue;
          }
        }
        observer.observe(target);
      }
    }
    function opening(event: Event) {
      const active = (event as CustomEvent<{ active: boolean }>).detail.active;
      stop();
      if (active) { skip = false; return; }
      if (enabled() && !skip) {
        // The original loader remains opaque through its final frame. The wash
        // below it passes through every click and never moves the page layout.
        handoff = surface!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 510, easing: easeOut });
        handoff.id = "gallery-handoff";
      }
      register(skip || historyPath === location.pathname || Boolean(location.hash));
      historyPath = null;
    }
    function input() {
      if (root.dataset.opening === "active") skip = true;
      handoff?.cancel();
    }
    function sync() {
      stop();
      root.dataset.galleryMotion = enabled() ? "ready" : "static";
      register(true);
    }
    window.addEventListener("ap:openingchange", opening, { signal });
    window.addEventListener("popstate", () => { historyPath = location.pathname; }, { signal });
    for (const name of ["pointerdown", "wheel", "touchmove", "keydown", "click"]) {
      window.addEventListener(name, input, { signal, capture: true, passive: true });
    }
    document.addEventListener("focusin", event => {
      const target = event.target instanceof Element ? event.target.closest(entrance) : null;
      if (target) {
        running.get(target)?.cancel();
        running.delete(target);
        played.add(target);
      }
    }, { signal });
    const preferences = new MutationObserver(sync);
    preferences.observe(root, { attributes: true, attributeFilter: ["data-motion"] });
    media.addEventListener("change", sync, { signal });
    device.connection?.addEventListener?.("change", sync, { signal });
    document.addEventListener("visibilitychange", sync, { signal });
    sync();
    return () => {
      events.abort();
      stop();
      preferences.disconnect();
      delete root.dataset.galleryMotion;
    };
  }, []);

  return <div ref={veil} className="gallery-handoff" aria-hidden="true" />;
}
