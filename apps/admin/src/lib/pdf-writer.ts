/**
 * T-389: eng oddiy PDF: har sahifa bitta JPEG rasm (jadval kanvasda chiziladi, harflar brauzer shriftida).
 * Kutubxonasiz: katalog, sahifalar, har sahifaga kontent oqimi va rasm obyekti, xref jadvali.
 */
export interface PdfPage {
  jpeg: Uint8Array;
  /** Rasm o'lchami, piksel */
  px: { w: number; h: number };
  /** Sahifa o'lchami, pt (A4: 595.28 × 841.89) */
  pt: { w: number; h: number };
}

const enc = new TextEncoder();
const num = (x: number) => String(Math.round(x * 100) / 100);

export function imagesToPdf(pages: readonly PdfPage[]): Uint8Array {
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const push = (b: Uint8Array | string) => {
    const bytes = typeof b === "string" ? enc.encode(b) : b;
    parts.push(bytes);
    size += bytes.length;
  };
  const obj = (id: number, body: () => void) => {
    offsets[id] = size;
    push(`${id} 0 obj\n`);
    body();
    push("\nendobj\n");
  };
  // Obyektlar: 1 katalog, 2 sahifalar, keyin har sahifaga 3 ta: sahifa, kontent, rasm
  const idOf = (i: number) => ({ page: 3 + i * 3, content: 4 + i * 3, image: 5 + i * 3 });
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () =>
    push(
      `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${idOf(i).page} 0 R`).join(" ")}] >>`,
    ),
  );
  pages.forEach((p, i) => {
    const id = idOf(i);
    const box = `${num(p.pt.w)} ${num(p.pt.h)}`;
    obj(id.page, () =>
      push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${box}] /Contents ${id.content} 0 R ` +
          `/Resources << /XObject << /Im${i} ${id.image} 0 R >> >> >>`,
      ),
    );
    const draw = `q ${num(p.pt.w)} 0 0 ${num(p.pt.h)} 0 0 cm /Im${i} Do Q`;
    obj(id.content, () => push(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
    obj(id.image, () => {
      push(
        `<< /Type /XObject /Subtype /Image /Width ${p.px.w} /Height ${p.px.h} /ColorSpace /DeviceRGB ` +
          `/BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`,
      );
      push(p.jpeg);
      push("\nendstream");
    });
  });
  const count = 3 + pages.length * 3;
  const xref = size;
  const rows = Array.from(
    { length: count - 1 },
    (_, k) => `${String(offsets[k + 1]).padStart(10, "0")} 00000 n \n`,
  );
  push(`xref\n0 ${count}\n0000000000 65535 f \n${rows.join("")}`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(size);
  let at = 0;
  for (const b of parts) {
    out.set(b, at);
    at += b.length;
  }
  return out;
}
