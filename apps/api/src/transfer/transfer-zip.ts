import { Zip, ZipPassThrough } from "fflate";

export interface ZipEntry {
  name: string;
  bytes: Uint8Array;
}

/**
 * ZIP oqimi (T-418). Rasm siqilmaydi (o'zi siqilgan), xotirada bir vaqtda faqat bitta fayl turadi: keyingisi
 * oldingisi yozib bo'lingach so'raladi
 */
export async function* zipStream(entries: AsyncIterable<ZipEntry>): AsyncGenerator<Uint8Array> {
  const ready: Uint8Array[] = [];
  const zip = new Zip((err, chunk) => {
    if (err) throw err;
    ready.push(chunk);
  });
  for await (const e of entries) {
    const file = new ZipPassThrough(e.name);
    zip.add(file);
    file.push(e.bytes, true);
    yield* ready.splice(0);
  }
  zip.end();
  yield* ready.splice(0);
}
