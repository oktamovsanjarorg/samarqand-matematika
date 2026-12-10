/** T-356: rasmni barmoq bilan kattalashtirib ko'rish: siljish va masshtab hisobi (transform-origin: 0 0) */
export interface PanZoom {
  scale: number;
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 6;

const axis = (pos: number, content: number, view: number) =>
  content <= view ? (view - content) / 2 : Math.min(0, Math.max(view - content, pos));

/** Rasm ekrandan chiqib ketmaydi; ekrandan kichik bo'lsa o'rtada turadi */
export function clampPan(t: PanZoom, content: Size, view: Size): PanZoom {
  return {
    scale: t.scale,
    x: axis(t.x, content.width * t.scale, view.width),
    y: axis(t.y, content.height * t.scale, view.height),
  };
}

/** `p` ostidagi joy o'rnida qolgan holda yangi masshtab */
export function zoomAt(t: PanZoom, scale: number, p: { x: number; y: number }): PanZoom {
  const s = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale));
  const k = s / t.scale;
  return { scale: s, x: p.x - (p.x - t.x) * k, y: p.y - (p.y - t.y) * k };
}
