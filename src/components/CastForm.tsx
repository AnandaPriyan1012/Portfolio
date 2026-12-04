import { useEffect, useRef } from 'react';
import type { createCastRenderer } from './cast-form-renderer';
import './cast-form.css';

export type CastFinish = 'palladium' | 'champagne' | 'graphite';

const channels = (finish: CastFinish) => [Number(finish === 'champagne'), Number(finish === 'graphite')];
const ease = (t: number) => t * t * (3 - 2 * t);

/** Original cast-metal study. The static rendering and the live mesh share a camera. */
type Props = { finish?: CastFinish; turning?: boolean; onCanTurn?: (ready: boolean) => void };
export default function CastForm({ finish = 'palladium', turning = false, onCanTurn }: Props) {
  const element = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const previousFinish = useRef(finish);
  const turn = useRef(turning);
  const onCapability = useRef(onCanTurn);
  const wake = useRef<(() => void) | null>(null);
  useEffect(() => { onCapability.current = onCanTurn; }, [onCanTurn]);
  useEffect(() => { turn.current = turning; wake.current?.(); }, [turning]);
  const applyFinish = useRef<((value: CastFinish) => void) | null>(null);

  useEffect(() => {
    previousFinish.current = finish;
    applyFinish.current?.(finish);
  }, [finish]);

  useEffect(() => {
    const root = element.current, surface = canvas.current;
    if (!root || !surface) return;
    const hero = root.closest('section') ?? root;
    const html = document.documentElement;
    const preferences = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    const pointer = matchMedia('(hover: hover) and (pointer: fine)');
    const device = navigator as Navigator & { deviceMemory?: number; connection?: EventTarget & { saveData?: boolean } };
    const quiet = () => preferences.matches || html.dataset.motion === 'off' || device.connection?.saveData ||
      (device.deviceMemory !== undefined && device.deviceMemory <= 2) ||
      (device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 2);
    const offered = () => visible && !document.hidden && html.dataset.opening !== 'active' && !quiet();
    let disposed = false, failed = false, loading = false;
    let visible = false, renderer: ReturnType<typeof createCastRenderer> = null;
    let frame = 0, previousTime = 0, entry = 0, lastWidth = 0, lastHeight = 0;
    let firstFrame = true, width = 0, height = 0;
    let angle = 0, velocity = 0, capable = false;

    function capability(value: boolean) {
      if (value !== capable) { capable = value; onCapability.current?.(value); }
    }
    let aimX = 0, aimY = 0, x = 0, y = 0, scroll = 0, scrollAim = 0;
    let [gold, graphite] = channels(previousFinish.current);
    let fromGold = gold, fromGraphite = graphite, toGold = gold, toGraphite = graphite, changeStart = 0;

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
    }
    function requestFrame() {
      if (renderer && !disposed && !frame && offered()) frame = requestAnimationFrame(paint);
    }
    function paint(now: number) {
      frame = 0;
      if (!renderer || !offered() || !width || !height) return;
      const dt = previousTime ? Math.min(.1,(now - previousTime) / 1000) : 1 / 60;
      previousTime = now;
      if (firstFrame) { entry = now; firstFrame = false; }
      const position = Math.min(1,(now - entry) / 1600);
      const arrival = Math.sin(position * Math.PI) * .082;
      const desiredVelocity = turn.current ? 2 * Math.PI / 46 : 0;
      velocity += (desiredVelocity - velocity) * (1 - Math.exp(-dt * 6.5));
      if (!turn.current && velocity < .0009) velocity = 0;
      angle = (angle + velocity * dt) % (2 * Math.PI);
      const materialT = Math.min(1,(now - changeStart) / 650);
      const mix = ease(materialT);
      gold = fromGold + (toGold - fromGold) * mix;
      graphite = fromGraphite + (toGraphite - fromGraphite) * mix;
      const damping = 1 - Math.exp(-dt * 8.5);
      x += (aimX-x)*damping; y += (aimY-y)*damping; scroll += (scrollAim-scroll)*damping;
      const moving = Math.abs(x - aimX) + Math.abs(y - aimY) + Math.abs(scroll - scrollAim) > .0015;
      const animating = moving || velocity > 0 || turn.current || position < 1 || materialT < 1;
      const resolution = animating ? Math.min(1,renderer.motionPixelLimit / Math.max(width,height)) : 1;
      renderer.draw(Math.round(width*resolution),Math.round(height*resolution),x*.24 + scroll*.34 + arrival + angle,
        y*.14 + scroll*.15,x*.035 - scroll*.07,gold,graphite);
      root!.dataset.renderer = 'webgl';
      if (animating) requestFrame();
      else previousTime = 0;
    }
    function measure() {
      const bounds = root!.getBoundingClientRect();
      const density = Math.min(devicePixelRatio || 1,1.5,1120 / Math.max(bounds.width,bounds.height,1));
      width = Math.max(1,Math.round(bounds.width * density));
      height = Math.max(1,Math.round(bounds.height * density));
      if (width !== lastWidth || height !== lastHeight) {
        lastWidth = width; lastHeight = height;
        requestFrame();
      }
    }
    async function activate() {
      if (!offered() || disposed) {
        stop();
        // Retain the last rendered pose offscreen; motion preferences always
        // switch to the still, including while the metal is changing.
        if (quiet()) {
          root!.dataset.renderer = 'poster';
          velocity = 0;
          capability(false);
        }
        return;
      }
      if (renderer) { capability(true); requestFrame(); return; }
      if (loading || failed) return;
      loading = true;
      try {
        const { createCastRenderer, loadCastLighting, loadCastMesh } = await import('./cast-form-renderer');
        if (disposed || !offered()) return;
        const [lighting, mesh] = await Promise.all([loadCastLighting(),loadCastMesh()]);
        if (disposed || !offered()) return;
        renderer = createCastRenderer(surface!,lighting,mesh);
        if (!renderer) { failed = true; return; }
        capability(true);
        measure();
        requestFrame();
      } catch {
        failed = true;
        root!.dataset.renderer = 'poster';
      } finally { loading = false; }
    }
    function updateScroll() {
      if (!visible || document.hidden) return;
      const box = hero.getBoundingClientRect();
      scrollAim = Math.max(0,Math.min(1,-box.top / Math.max(1,box.height)));
      requestFrame();
    }
    function move(e: PointerEvent) {
      if (!pointer.matches || e.pointerType !== 'mouse' || !offered()) return;
      const box = hero.getBoundingClientRect();
      aimX = Math.max(-1,Math.min(1,2 * (e.clientX - box.left) / box.width - 1));
      aimY = Math.max(-1,Math.min(1,2 * (e.clientY - box.top) / box.height - 1));
      requestFrame();
    }
    function leave() { aimX = 0; aimY = 0; requestFrame(); }
    function contextLost(event: Event) {
      event.preventDefault();
      stop();
      renderer?.dispose();
      renderer = null;
      failed = true;
      capability(false);
      root!.dataset.renderer = 'poster';
    }
    function restore() { failed = false; firstFrame = true; void activate(); }
    wake.current = requestFrame;
    applyFinish.current = (value) => {
      const [g, c] = channels(value);
      if (g === toGold && c === toGraphite) return;
      fromGold = gold; fromGraphite = graphite; toGold = g; toGraphite = c;
      changeStart = performance.now();
      requestFrame();
    };
    const size = new ResizeObserver(measure);
    const seen = new IntersectionObserver(([item]) => {
      visible = item.isIntersecting;
      if (visible) updateScroll();
      void activate();
    },{ threshold:0 });
    const options = new MutationObserver(activate);
    size.observe(root);
    seen.observe(root);
    options.observe(html,{ attributes:true,attributeFilter:['data-motion','data-opening'] });
    preferences.addEventListener('change',activate);
    device.connection?.addEventListener('change',activate);
    document.addEventListener('visibilitychange',activate);
    window.addEventListener('scroll',updateScroll,{ passive:true });
    hero.addEventListener('pointermove',move as EventListener,{ passive:true });
    hero.addEventListener('pointerleave',leave);
    surface.addEventListener('webglcontextlost',contextLost);
    surface.addEventListener('webglcontextrestored',restore);
    measure();
    return () => {
      disposed = true; stop(); applyFinish.current = null; wake.current = null;
      size.disconnect(); seen.disconnect(); options.disconnect();
      preferences.removeEventListener('change',activate);
      device.connection?.removeEventListener('change',activate);
      document.removeEventListener('visibilitychange',activate);
      window.removeEventListener('scroll',updateScroll);
      hero.removeEventListener('pointermove',move as EventListener);
      hero.removeEventListener('pointerleave',leave);
      surface.removeEventListener('webglcontextlost',contextLost);
      surface.removeEventListener('webglcontextrestored',restore);
      renderer?.dispose(!surface.isConnected);
    };
  }, []);

  return <div className="cast-form" ref={element} data-renderer="poster" data-finish={finish} aria-hidden="true">
    <img className="cast-form__poster" src="/media/cast-form-poster.webp" width="1120" height="1120"
      alt="" decoding="async" fetchPriority="high" draggable={false} />
    <canvas ref={canvas} className="cast-form__surface" />
  </div>;
}
