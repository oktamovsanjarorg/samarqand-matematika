import { clampPan, zoomAt, type PanZoom } from "./pan-zoom";

const DOUBLE_TAP_MS = 300;
const TAP_MOVE_PX = 10;
const DOUBLE_TAP_ZOOM = 2.5;

type Point = { x: number; y: number };
export interface PanZoomControl {
  /** Tugmalar uchun: ekran o'rtasiga nisbatan */
  zoomBy: (k: number) => void;
  detach: () => void;
}

/** Barmoqlar o'rtasi va orasidagi masofa (bitta barmoqda 0) */
function grip(fingers: Map<number, Point>): Point & { d: number } {
  const [a = { x: 0, y: 0 }, b] = [...fingers.values()];
  return b
    ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }
    : { x: a.x, y: a.y, d: 0 };
}

interface Stage {
  get: () => PanZoom;
  set: (t: PanZoom) => void;
  local: (e: { clientX: number; clientY: number }) => Point;
}

/** Barmoq va sichqoncha: surish, ikki barmoq, ikki marta bosish */
function pointerHandlers(view: HTMLElement, s: Stage) {
  const fingers = new Map<number, Point>();
  let moved = 0;
  let multi = false;
  let lastTap = { at: 0, x: 0, y: 0 };
  const down = (e: PointerEvent) => {
    if (fingers.size >= 2) return;
    if (!fingers.size) {
      moved = 0;
      multi = false;
    }
    view.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, s.local(e));
    if (fingers.size === 2) multi = true;
  };
  const move = (e: PointerEvent) => {
    if (!fingers.has(e.pointerId)) return;
    const from = grip(fingers);
    fingers.set(e.pointerId, s.local(e));
    const to = grip(fingers);
    moved += Math.hypot(to.x - from.x, to.y - from.y);
    const t = s.get();
    const panned = { ...t, x: t.x + to.x - from.x, y: t.y + to.y - from.y };
    s.set(from.d && to.d ? zoomAt(panned, (t.scale * to.d) / from.d, to) : panned);
  };
  const up = (e: PointerEvent) => {
    const tap = fingers.delete(e.pointerId) && !fingers.size && !multi && moved <= TAP_MOVE_PX;
    if (!tap || e.type === "pointercancel") return;
    const p = s.local(e);
    const near = Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 40;
    const double = near && e.timeStamp - lastTap.at < DOUBLE_TAP_MS;
    lastTap = { at: double ? 0 : e.timeStamp, ...p };
    if (double) s.set(zoomAt(s.get(), s.get().scale > 1.05 ? 1 : DOUBLE_TAP_ZOOM, p));
  };
  return { down, move, up };
}

/**
 * T-356: `view` ichidagi `content` ni kattalashtirish va surish. Har harakatda React qayta chizilmaydi:
 * transform to'g'ridan-to'g'ri yoziladi, foiz esa `onPercent` ga beriladi. Admin va Mini App uchun bitta kod
 */
export function attachPanZoom(
  view: HTMLElement,
  content: HTMLElement,
  onPercent: (percent: number) => void,
): PanZoomControl {
  let state: PanZoom = { scale: 1, x: 0, y: 0 };
  const apply = (next: PanZoom) => {
    // offsetWidth: transform'dan oldingi o'lcham
    state = clampPan(
      next,
      { width: content.offsetWidth, height: content.offsetHeight },
      { width: view.clientWidth, height: view.clientHeight },
    );
    content.style.transform = `translate(${state.x}px, ${state.y}px) scale(${state.scale})`;
    onPercent(Math.round(state.scale * 100));
  };
  const local: Stage["local"] = (e) => {
    const r = view.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const { down, move, up } = pointerHandlers(view, { get: () => state, set: apply, local });
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    apply(zoomAt(state, state.scale * Math.exp(-e.deltaY / 400), local(e)));
  };
  const off = new AbortController();
  const { signal } = off;
  view.addEventListener("pointerdown", down, { signal });
  view.addEventListener("pointermove", move, { signal });
  view.addEventListener("pointerup", up, { signal });
  view.addEventListener("pointercancel", up, { signal });
  view.addEventListener("wheel", wheel, { signal, passive: false });
  const resize = new ResizeObserver(() => apply(state));
  resize.observe(view);
  resize.observe(content);
  return {
    zoomBy: (k) =>
      apply(zoomAt(state, state.scale * k, { x: view.clientWidth / 2, y: view.clientHeight / 2 })),
    detach: () => {
      off.abort();
      resize.disconnect();
    },
  };
}
