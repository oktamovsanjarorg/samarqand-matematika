/**
 * T-194: natija kartasi (900×900 JPEG) Canvas'da chiziladi: serverda rasm kutubxonasi kerak emas.
 * Ona tili loyihasida PNG 1.2 MB chiqqan; JPEG 0.9 da ~100 KB, Telegram baribir JPEG'ga o'giradi.
 * Ranglar tokenlardan (CSS o'zgaruvchilari): UI'da hex yozilmaydi.
 */
export interface ShareCardData {
  kicker: string;
  title: string;
  /** Asosiy son: "18/20" */
  big: string;
  /** "2-oʻrin · 45 ishtirokchi" yoki "Daraja: A" */
  sub: string;
  name: string;
}

const SIZE = 900;
const PAD = 70;
const FONT = '"Commissioner Variable", sans-serif';
const WHITE = "white";
const SOFT = "rgba(255, 255, 255, 0.78)";

const token = (name: string) =>
  `rgb(${getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).join(", ")})`;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Sig'magan matn "…" bilan qisqartiriladi */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  p: { y: number; size: number; weight: number; color: string },
) {
  ctx.font = `${p.weight} ${p.size}px ${FONT}`;
  ctx.fillStyle = p.color;
  ctx.fillText(fit(ctx, s, SIZE - 2 * PAD), SIZE / 2, p.y);
}

async function draw(ctx: CanvasRenderingContext2D, d: ShareCardData) {
  ctx.fillStyle = token("--c-brand");
  ctx.fillRect(0, 0, SIZE, SIZE);
  const logo = await loadImage("/logo.jpg");
  if (logo) {
    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.roundRect(SIZE / 2 - 70, 60, 140, 140, 28);
    ctx.fill();
    ctx.drawImage(logo, SIZE / 2 - 64, 66, 128, 128);
  }
  ctx.textAlign = "center";
  text(ctx, "Samarqand matematika maktabi", { y: 260, size: 34, weight: 700, color: SOFT });
  text(ctx, d.kicker, { y: 340, size: 32, weight: 600, color: SOFT });
  text(ctx, d.title, { y: 400, size: 46, weight: 800, color: WHITE });
  text(ctx, d.big, { y: 590, size: 170, weight: 800, color: WHITE });
  text(ctx, d.sub, { y: 670, size: 44, weight: 700, color: WHITE });
  text(ctx, d.name, { y: 800, size: 40, weight: 600, color: SOFT });
}

export async function renderShareCard(d: ShareCardData): Promise<Blob> {
  await document.fonts.load(`800 170px ${FONT}`).catch(() => undefined);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Rasm chizib boʻlmadi");
  await draw(ctx, d);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Rasm chizib boʻlmadi"))), "image/jpeg", 0.9),
  );
}
