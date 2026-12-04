import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import FeatureArt, { type FeaturedProjectId } from "./feature-artwork";
import { createParticleStage } from "./feature-particles";
import "./feature-sculpture.css";

type Props = {
  feature: FeaturedProjectId;
  particleView: boolean;
  stageRef: RefObject<HTMLElement | null>;
  onUnavailable?: () => void;
};

type Connection = EventTarget & { saveData?: boolean };
type Device = Navigator & { deviceMemory?: number; connection?: Connection };

const duration = 1520;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
function smooth(value: number) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

export default function FeatureSculpture({ feature, particleView, stageRef, onUnavailable }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const request = useRef({ feature, particleView, onUnavailable });
  const update = useRef<((id: FeaturedProjectId, sculpture: boolean) => void) | null>(null);
  const [splitSource, setSplitSource] = useState<FeaturedProjectId | null>(null);

  useLayoutEffect(() => {
    const layer = host.current;
    // React may attach a parent ref after its child's first layout effect.
    const stage = stageRef.current ?? layer?.closest<HTMLElement>(".feature-stage");
    const plane = viewport.current;
    const surface = canvas.current;
    if (!stage || !layer || !plane || !surface) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
    const pointer = matchMedia("(hover: hover) and (pointer: fine)");
    const device = navigator as Device;
    const root = document.documentElement;
    const box = plane.getBoundingClientRect();
    let inView = box.bottom > 0 && box.top < innerHeight && box.width > 0 && box.height > 0;
    let width = box.width;
    let height = box.height;
    let renderer: ReturnType<typeof createParticleStage> | undefined;
    let current = request.current.feature;
    let sculpture = request.current.particleView;
    let failed = false;
    let frame = 0;
    let started: number | null = null;
    let pointerX = 0;
    let pointerY = 0;

    const canDraw = () => inView && !document.hidden && root.dataset.opening !== "active";
    const quiet = () => reduced.matches || root.dataset.motion === "off" || Boolean(device.connection?.saveData) ||
      (device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 2) ||
      (device.deviceMemory !== undefined && device.deviceMemory <= 2);
    const density = () => Math.min(quiet() ? 1 : 1.5, devicePixelRatio || 1, 1500 / Math.max(1, width, height));

    function setState(value: "photo" | "sculpture" | "transition" | "unavailable") {
      layer!.dataset.sculptureState = value;
    }

    function cancelFrame() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function unavailable() {
      failed = true;
      started = null;
      cancelFrame();
      renderer?.dispose();
      renderer = undefined;
      setSplitSource(null);
      setState("unavailable");
      request.current.onUnavailable?.();
    }

    function prepare(initial: FeaturedProjectId) {
      if (failed || !canDraw() || !width || !height) return false;
      if (!renderer) {
        try {
          renderer = createParticleStage(surface!, initial);
          renderer.resize(width, height, density());
          renderer.draw(0, 1, 0, 0, 0);
        } catch {
          unavailable();
          return false;
        }
      } else {
        // The visitor may have resized while the artwork was in photo mode.
        renderer.resize(width, height, density());
      }
      return true;
    }

    function settle() {
      cancelFrame();
      started = null;
      setSplitSource(null);
      layer!.style.opacity = sculpture ? "1" : "0";
      if (failed) { setState("unavailable"); return; }
      setState(sculpture ? "sculpture" : "photo");
      if (sculpture && prepare(current)) renderer!.draw(0, 1, 0, pointerX, pointerY);
    }

    function render(time: number) {
      frame = 0;
      if (!canDraw() || quiet() || !renderer) { settle(); return; }
      if (started === null) {
        if (sculpture) renderer.draw(0, 1, 0, pointerX, pointerY);
        return;
      }
      const progress = clamp((time - started) / duration);
      if (progress >= 1) { settle(); return; }

      const opening = smooth(progress / .46);
      const morph = smooth((progress - .22) / .51);
      const burst = Math.sin(Math.PI * smooth((progress - .16) / .62));
      layer!.style.setProperty("--rift-slide", (opening * 70).toFixed(2) + "%");
      layer!.style.setProperty("--rift-rise", (opening * 7).toFixed(2) + "%");
      layer!.style.setProperty("--rift-yaw", (opening * 27).toFixed(2) + "deg");
      layer!.style.setProperty("--rift-turn", (opening * 5).toFixed(2) + "deg");
      layer!.style.setProperty("--rift-opacity", String(1 - smooth((progress - .23) / .2)));
      layer!.style.opacity = sculpture ? "1" : String(1 - smooth((progress - .79) / .21));
      renderer.draw(time - started, morph, burst, pointerX, pointerY);
      frame = requestAnimationFrame(render);
    }

    function choose(next: FeaturedProjectId, show: boolean) {
      const previous = current;
      const wasSculpture = sculpture;
      const interrupted = started !== null;
      current = next;
      sculpture = show;
      if (next === previous && show === wasSculpture) return;
      cancelFrame();
      pointerX = 0;
      pointerY = 0;
      if (next !== previous && canDraw() && !quiet() && prepare(previous)) {
        // On rapid selection setFeature starts at the last drawn geometry. Don't
        // re-cover that mid-flight object with a photo the visitor never saw.
        renderer!.setFeature(next);
        setSplitSource(wasSculpture || interrupted ? null : previous);
        setState("transition");
        started = performance.now();
        render(started);
      } else {
        if (next !== previous) renderer?.setFeature(next);
        settle();
      }
    }

    function resize() {
      width = plane!.clientWidth;
      height = plane!.clientHeight;
      layer!.style.setProperty("--rift-source-width", stage!.clientWidth + "px");
      if (renderer && canDraw() && (sculpture || started !== null)) renderer.resize(width, height, density());
      if (sculpture && started === null) settle();
    }

    function sync() {
      if (!canDraw() || quiet()) {
        pointerX = 0;
        pointerY = 0;
        settle();
      } else if (started === null) settle();
    }

    function move(event: PointerEvent) {
      if (!sculpture || started !== null || event.pointerType !== "mouse" || !pointer.matches || quiet() || !canDraw() || !renderer) return;
      const rect = plane!.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      const x = inside ? (event.clientX - rect.left) / rect.width * 2 - 1 : 0;
      const y = inside ? (event.clientY - rect.top) / rect.height * 2 - 1 : 0;
      if (x === pointerX && y === pointerY) return;
      pointerX = x;
      pointerY = y;
      if (!frame) frame = requestAnimationFrame(render);
    }
    function leave() {
      if (!pointerX && !pointerY) return;
      pointerX = 0;
      pointerY = 0;
      if (sculpture && started === null && canDraw() && !frame) frame = requestAnimationFrame(render);
    }
    function lost(event: Event) { event.preventDefault(); unavailable(); }
    function restored() { failed = false; settle(); }

    update.current = choose;
    const sizes = new ResizeObserver(resize);
    sizes.observe(plane);
    sizes.observe(stage);
    const presence = new IntersectionObserver(entries => {
      const visible = entries[entries.length - 1].isIntersecting;
      if (inView !== visible) { inView = visible; sync(); }
    });
    presence.observe(plane);
    const preferences = new MutationObserver(sync);
    preferences.observe(root, { attributes: true, attributeFilter: ["data-motion"] });
    reduced.addEventListener("change", sync);
    device.connection?.addEventListener?.("change", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("ap:openingchange", sync);
    stage.addEventListener("pointermove", move, { passive: true });
    stage.addEventListener("pointerleave", leave);
    surface.addEventListener("contextlost", lost);
    surface.addEventListener("contextrestored", restored);
    resize();
    settle();

    return () => {
      update.current = null;
      cancelFrame();
      sizes.disconnect();
      presence.disconnect();
      preferences.disconnect();
      reduced.removeEventListener("change", sync);
      device.connection?.removeEventListener?.("change", sync);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("ap:openingchange", sync);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerleave", leave);
      surface.removeEventListener("contextlost", lost);
      surface.removeEventListener("contextrestored", restored);
      renderer?.dispose();
    };
  }, [stageRef]);

  useLayoutEffect(() => {
    request.current = { feature, particleView, onUnavailable };
    update.current?.(feature, particleView);
  }, [feature, particleView, onUnavailable]);

  return (
    <div ref={host} className="feature-sculpture" data-feature={feature} aria-hidden="true">
      <div ref={viewport} className="feature-sculpture-viewport">
        <canvas ref={canvas} className="feature-sculpture-canvas" />
        {splitSource && ["left", "right"].map(side => (
          <div className={`feature-rift-half feature-rift-${side}`} key={side}>
            <div className="feature-rift-source" data-feature={splitSource}>
              <div className="feature-art feature-rift-art"><FeatureArt featureId={splitSource} /></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
