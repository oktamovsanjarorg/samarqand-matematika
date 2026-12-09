/**
 * Test fayli → sahifa rasmlari (T-336): PDF brauzerda pdf.js bilan chiziladi, rasm qayta siqiladi.
 * Server faqat JPEG qabul qiladi va hech narsa o'girmaydi: og'ir ish ustoz qurilmasida.
 */
const MAX_WIDTH = 1600;
const QUALITY = 0.85;

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Rasmni saqlab boʻlmadi"))), "image/jpeg", QUALITY),
  );
}

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Brauzer rasm chiza olmadi");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  return [c, ctx];
}

async function imagePage(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_WIDTH / bmp.width);
  const [c, ctx] = canvasOf(bmp.width * scale, bmp.height * scale);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return toJpeg(c);
}

async function* pdfPages(file: File): AsyncGenerator<Blob> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: MAX_WIDTH / base.width });
    const [c] = canvasOf(viewport.width, viewport.height);
    await page.render({ canvas: c, viewport }).promise;
    yield toJpeg(c);
  }
  await task.destroy();
}

export const isPdf = (f: File) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

/** Fayllardan sahifalar ketma-ket (yuklash jarayonini ko'rsatish uchun) */
export async function* pagesOf(files: File[]): AsyncGenerator<Blob> {
  for (const f of files) {
    if (isPdf(f)) yield* pdfPages(f);
    else if (f.type.startsWith("image/")) yield await imagePage(f);
    else throw new Error(`«${f.name}»: faqat PDF yoki rasm`);
  }
}
