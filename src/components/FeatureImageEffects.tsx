import { useEffect, useId, useRef, type RefObject } from "react";
import "./feature-image-effects.css";

type Props = {
  feature: "vantara" | "cirs" | "community";
  stageRef: RefObject<HTMLElement | null>;
  active?: boolean;
};

type NetworkPreference = EventTarget & { saveData?: boolean };
const printDuration = 1380;
const rippleDuration = 780;
let rippleField: string | null | undefined;

// Red and green encode the two slopes of a circular wave. Alpha restricts
// refraction to its footprint, leaving every pixel outside the wave intact.
function makeRippleField() {
  const size = 112;
  const tile = document.createElement("canvas");
  tile.width = tile.height = size;
  const context = tile.getContext("2d");
  if (!context) return null;
  const field = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (2 * x + 1) / size - 1, dy = (2 * y + 1) / size - 1;
      const radius = Math.hypot(dx, dy);
      const envelope = Math.max(0, 1 - radius * radius);
      const slope = Math.sin(radius * 13.5) * envelope / Math.max(radius, .001);
      const i = 4 * (y * size + x);
      field.data[i] = 128 + 122 * dx * slope;
      field.data[i + 1] = 128 + 122 * dy * slope;
      field.data[i + 2] = 128;
      field.data[i + 3] = 255 * Math.min(1, envelope * 6);
    }
  }
  context.putImageData(field, 0, 0);
  return tile.toDataURL();
}

function getRippleField() {
  if (rippleField === undefined) {
    try {
      rippleField = makeRippleField();
    } catch {
      // Privacy settings can disable canvas image export. The native photograph remains available.
      rippleField = null;
    }
  }
  return rippleField;
}

export default function FeatureImageEffects({ feature, stageRef, active = true }: Props) {
  const filterId = "feature-refraction-" + useId().replace(/[^\w-]/g, "");
  const filterRef = useRef<SVGFilterElement>(null);
  const fieldRef = useRef<SVGFEImageElement>(null);
  const scaleRef = useRef<SVGFEDisplacementMapElement>(null);

  useEffect(() => {
    const stage = stageRef.current, filter = filterRef.current, field = fieldRef.current, scale = scaleRef.current;
    if (!stage || !filter || !field || !scale || !active) return;
    const hero = stage.closest<HTMLElement>("[data-feature-hero]");
    const art = filter.closest(".feature-art");
    if (!hero || !art) return;
    const images = Array.from(art.querySelectorAll<HTMLImageElement>("img"));
    const html = document.documentElement;
    const media = matchMedia("(prefers-reduced-motion: no-preference) and (forced-colors: none)");
    const pointer = matchMedia("(hover: hover) and (pointer: fine)");
    const device = navigator as Navigator & { connection?: NetworkPreference; deviceMemory?: number };
    const canPrint = typeof CSS.registerProperty === "function" && CSS.supports("mask-image", "radial-gradient(black, transparent)");
    const canRefract = typeof SVGFEDisplacementMapElement !== "undefined";
    if (!canPrint) return;

    let loaded = false, disposed = false, revealed = false, frame = 0;
    let wetImage: HTMLImageElement | undefined;
    let centerX = 0, centerY = 0, wetWidth = 0, wetHeight = 0, lastInput = 0;
    let animations: Animation[] = [];
    const available = () => media.matches && html.dataset.motion === "on" && !device.connection?.saveData &&
      !(device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 2) &&
      !(device.deviceMemory && device.deviceMemory <= 2);
    const covered = () => html.dataset.opening === "active" || document.hidden;

    function clearPrint() {
      animations.forEach(animation => {
        animation.onfinish = null;
        animation.cancel();
      });
      animations = [];
      images.forEach(image => {
        delete image.dataset.featurePrint;
        image.parentElement?.style.removeProperty("--feature-print-height");
      });
    }

    function clearWave() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (wetImage) {
        wetImage.style.removeProperty("--feature-refraction");
        delete wetImage.dataset.featureRipple;
        wetImage = undefined;
      }
    }

    function sync() {
      if (disposed) return;
      if (!available() || covered()) {
        clearPrint();
        clearWave();
        delete stage!.dataset.featureImageEffects;
        return;
      }
      if (!loaded) return;
      stage!.dataset.featureImageEffects = "ready";
      if (revealed) return;
      revealed = true;
      for (const image of images) {
        if (!image.naturalWidth) continue;
        if (image.parentElement?.tagName === "FIGURE") {
          image.parentElement.style.setProperty("--feature-print-height", image.offsetHeight + "px");
        }
        image.dataset.featurePrint = "revealing";
        const animation = image.animate([
          { "--feature-dot-radius": "2.25px", offset: 0 },
          { "--feature-dot-radius": "2.65px", offset: .22 },
          { "--feature-dot-radius": "4.2px", offset: .63 },
          { "--feature-dot-radius": "6.55px", offset: 1 },
        ], { duration: printDuration, easing: "ease-in-out" });
        animations.push(animation);
        animation.onfinish = () => {
          delete image.dataset.featurePrint;
          image.parentElement?.style.removeProperty("--feature-print-height");
        };
      }
    }

    function drawWave(now: number) {
      frame = 0;
      if (!wetImage || covered() || !available()) { clearWave(); return; }
      const progress = Math.min(1, (now - lastInput) / rippleDuration);
      if (progress >= 1) { clearWave(); return; }
      const diameter = Math.max(86, Math.min(260, wetWidth * .48, wetHeight * .75)) * (.88 + .48 * progress);
      field!.setAttribute("x", String(centerX - diameter / 2));
      field!.setAttribute("y", String(centerY - diameter / 2));
      field!.setAttribute("width", String(diameter));
      field!.setAttribute("height", String(diameter));
      scale!.setAttribute("scale", String(Math.min(52, diameter * .29) * (1 - progress) ** 1.55));
      frame = requestAnimationFrame(drawWave);
    }

    function disturb(image: HTMLImageElement, x: number, y: number, bounds: DOMRect) {
      if (!loaded || !canRefract || !available() || covered() || !image.naturalWidth) return;
      if (wetImage !== image) {
        clearWave();
        const texture = getRippleField();
        if (!texture) return;
        if (!field!.hasAttribute("href")) field!.setAttribute("href", texture);
        wetImage = image;
        wetWidth = image.offsetWidth;
        wetHeight = image.offsetHeight;
        // Keep the source's real border and drop shadow inside the filter surface.
        filter!.setAttribute("width", String(wetWidth + 160));
        filter!.setAttribute("height", String(wetHeight + 160));
        image.style.setProperty("--feature-refraction", `url("#${filterId}")`);
        image.dataset.featureRipple = "active";
      }
      centerX = (x - bounds.left) * wetWidth / bounds.width;
      centerY = (y - bounds.top) * wetHeight / bounds.height;
      lastInput = performance.now();
      if (!frame) frame = requestAnimationFrame(drawWave);
    }

    function disturbAt(event: PointerEvent) {
      if (!available() || covered()) return;
      // The phone capture is drawn over the wide one. Hit-test it first.
      for (let i = images.length - 1; i >= 0; i--) {
        const image = images[i], bounds = image.getBoundingClientRect();
        if (event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom) {
          disturb(image, event.clientX, event.clientY, bounds);
          return;
        }
      }
    }

    function move(event: PointerEvent) {
      if (event.pointerType === "mouse" && pointer.matches) disturbAt(event);
    }

    let touch: { id: number; x: number; y: number; start: number } | undefined;
    function touchStart(event: PointerEvent) {
      if (event.pointerType === "touch" && event.isPrimary && !(event.target as Element).closest("a,button")) {
        touch = { id: event.pointerId, x: event.clientX, y: event.clientY, start: performance.now() };
      }
    }
    function touchEnd(event: PointerEvent) {
      if (touch?.id !== event.pointerId) return;
      if (event.type === "pointerup" && performance.now() - touch.start < 550 &&
          Math.hypot(event.clientX - touch.x, event.clientY - touch.y) < 12) disturbAt(event);
      touch = undefined;
    }

    function keyboardLight(event: FocusEvent) {
      if (!(event.target instanceof HTMLElement) || !event.target.matches(":focus-visible") || !available() || covered()) return;
      const image = images[0];
      if (image) {
        const bounds = image.getBoundingClientRect();
        disturb(image, bounds.x + bounds.width * .42, bounds.y + bounds.height * .42, bounds);
      }
    }

    const preferences = new MutationObserver(sync);
    preferences.observe(html, { attributes: true, attributeFilter: ["data-opening", "data-motion"] });
    media.addEventListener("change", sync);
    device.connection?.addEventListener?.("change", sync);
    document.addEventListener("visibilitychange", sync);
    stage.addEventListener("pointermove", move, { passive: true });
    stage.addEventListener("pointerdown", touchStart, { passive: true });
    stage.addEventListener("pointerup", touchEnd, { passive: true });
    stage.addEventListener("pointercancel", touchEnd, { passive: true });
    hero.addEventListener("focusin", keyboardLight);
    const resize = new ResizeObserver(clearWave);
    images.forEach(image => resize.observe(image));
    void Promise.allSettled(images.map(image => image.decode())).then(() => { loaded = true; sync(); });

    return () => {
      disposed = true;
      clearPrint();
      clearWave();
      delete stage.dataset.featureImageEffects;
      preferences.disconnect();
      resize.disconnect();
      media.removeEventListener("change", sync);
      device.connection?.removeEventListener?.("change", sync);
      document.removeEventListener("visibilitychange", sync);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerdown", touchStart);
      stage.removeEventListener("pointerup", touchEnd);
      stage.removeEventListener("pointercancel", touchEnd);
      hero.removeEventListener("focusin", keyboardLight);
    };
  }, [active, feature, filterId, stageRef]);

  return (
    <svg aria-hidden="true" focusable="false" className="feature-filter-bank" width="0" height="0">
      <defs>
        <filter id={filterId} ref={filterRef} x="-80" y="-80" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feImage ref={fieldRef} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="field" />
          <feDisplacementMap ref={scaleRef} in="SourceGraphic" in2="field" scale="0" xChannelSelector="R" yChannelSelector="G" result="refraction" />
          <feComposite in="refraction" in2="field" operator="in" result="wet" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="wet" /></feMerge>
        </filter>
      </defs>
    </svg>
  );
}
