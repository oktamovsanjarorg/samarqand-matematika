import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import {
  PHOTO_FORMAT,
  PHOTO_PART_BYTES,
  transferFile,
  type TransferPhotoInput,
  type TransferPhotos,
  type TransferRow,
} from "@samarqand/shared";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { AuditService } from "../audit/audit.service";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { MediaStore } from "../storage/media-store";
import { HISTORY } from "./transfer-history.sql";
import { PHOTOS } from "./transfer-photos.sql";
import { zipStream, type ZipEntry } from "./transfer-zip";
import { tashkentDay } from "./transfer.service";

/** size null: yozuvi bor, fayli diskda yo'q */
type Photo = TransferRow<"photos"> & { path: string; size: number | null };
interface Part {
  at: string;
  n: number;
  photos: Photo[];
  parts: number;
  total: number;
}

/** Ketma-ket bo'linadi: har qism chegaradan oshmaydi, tartib o'zgarmas, shuning uchun qismlar alohida so'ralsa ham mos */
export function splitPhotos<T extends { size: number | null }>(photos: T[], max = PHOTO_PART_BYTES): T[][] {
  const parts: T[][] = [];
  let used = Infinity;
  for (const p of photos) {
    // Har rasmga ro'yxatdagi yozuvi va zip sarlavhasi uchun ~1 KB
    const size = (p.size ?? 0) + 1024;
    if (used + size > max) {
      parts.push([]);
      used = 0;
    }
    parts.at(-1)?.push(p);
    used += size;
  }
  return parts;
}

/** T-418 (BR-E02): rasmlar Excel yonida ZIP fayllarda, har rasm Exceldagi yozuvning id siga bog'langan */
@Injectable()
export class TransferPhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly media: MediaStore,
    private readonly notify: NotifyService,
  ) {}

  async plan(): Promise<TransferPhotos> {
    const at = new Date().toISOString();
    const photos = await this.read(at);
    return {
      at,
      count: photos.length,
      missing: photos.filter((p) => p.size === null).length,
      bytes: photos.reduce((sum, p) => sum + (p.size ?? 0), 0),
      parts: splitPhotos(photos).length,
    };
  }

  /** Brauzerga oqim. Avval jurnal: yozuvsiz fayl berilmaydi */
  async file(actorId: string, n: number, at: string): Promise<{ name: string; body: Readable }> {
    const part = await this.part(n, at);
    await this.log(actorId, part, "file");
    return { name: this.name(part), body: Readable.from(zipStream(this.entries(part))) };
  }

  /** Ustozning o'z chatiga. ZIP vaqtincha diskka yoziladi va yuborilgach o'chadi: xotirada turmaydi */
  async chat(actorId: string, n: number, at: string): Promise<void> {
    const part = await this.part(n, at);
    await this.log(actorId, part, "chat");
    const dir = await mkdtemp(join(tmpdir(), "rasmlar-"));
    try {
      const path = join(dir, "part.zip");
      await pipeline(Readable.from(zipStream(this.entries(part))), createWriteStream(path, { mode: 0o600 }));
      const name = this.name(part);
      if (!(await this.notify.documentToUser(actorId, { path, name }, `📎 ${name} (${n}/${part.parts})`)))
        throw new ConflictException({
          code: "BOT_BLOCKED",
          message: "Bot faylni yubora olmadi. Botga /start bosing va qayta urinib koʻring",
        });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  private name = (p: Part) => `rasmlar-${tashkentDay(p.at)}-${p.n}.zip`;

  private log(actorId: string, p: Part, to: TransferPhotoInput["to"]) {
    const data = { part: p.n, parts: p.parts, photos: p.photos.length, to };
    return this.audit.log({ actorId, action: "transfer.photos", entity: "Transfer", data });
  }

  private async part(n: number, at: string): Promise<Part> {
    const all = await this.read(at);
    const parts = splitPhotos(all);
    const photos = parts[n - 1];
    if (!photos) throw new NotFoundException("Rasmlar topilmadi. Sahifani yangilang");
    return { at, n, photos, parts: parts.length, total: all.length };
  }

  /** Bittalab: rasm o'qiladi, yoziladi, keyingisi. Ro'yxat (rasmlar.json) oxirida: hash o'qilganda ma'lum bo'ladi */
  private async *entries(p: Part): AsyncGenerator<ZipEntry> {
    const items: object[] = [];
    for (const { path, size, file, ...photo } of p.photos) {
      const bytes =
        size === null
          ? null
          : await this.media.read(path).then(
              (f) => f.body,
              () => null,
            );
      const sha256 = bytes && createHash("sha256").update(bytes).digest("hex");
      items.push({ file: bytes && file, ...photo, bytes: bytes?.length ?? 0, sha256 });
      if (bytes) yield { name: file, bytes };
    }
    const head = { format: PHOTO_FORMAT, exportedAt: p.at, part: p.n, parts: p.parts, total: p.total };
    yield { name: "rasmlar.json", bytes: Buffer.from(JSON.stringify({ ...head, items }, null, 1)) };
  }

  /** `at` gacha yuklangan rasmlar: qismlar orasida yangi rasm kelsa ham bo'linish siljimaydi */
  private async read(at: string): Promise<Photo[]> {
    const [, , , rows] = await this.prisma.$transaction([
      this.prisma.$executeRaw`SET TRANSACTION READ ONLY`,
      this.prisma.$executeRaw`SET LOCAL statement_timeout = '10s'`,
      // So'rov uzun, ma'lumot kam: JIT kompilyatsiyasi soniyalab cho'zilib, chegaraga urilardi (T-417)
      this.prisma.$executeRaw`SET LOCAL jit = off`,
      this.prisma.$queryRaw<{ row: { path: string } }[]>`
        with ${HISTORY} select row_to_json(p) as row from (${PHOTOS}) p where p."createdAt" <= ${at}::timestamptz`,
    ]);
    const shape = transferFile.shape.photos.element;
    const photos: Photo[] = [];
    for (const { row } of rows)
      photos.push({ ...shape.parse(row), path: row.path, size: await this.media.size(row.path) });
    return photos;
  }
}
