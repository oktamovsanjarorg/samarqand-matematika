import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { MediaStore, sniffImage } from "../storage/media-store";

const NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** E'lon rasmi (T-362): avval yuklanadi, e'lon fayl nomi bilan yuboriladi. Nomni faqat server yaratadi */
@Injectable()
export class BroadcastPhotos {
  constructor(private readonly media: MediaStore) {}

  async add(body: unknown): Promise<{ photo: string }> {
    if (!Buffer.isBuffer(body) || !body.length) throw new BadRequestException("Rasm yuboring");
    const image = sniffImage(body);
    if (!image) throw new BadRequestException("Faqat rasm (JPG, PNG, WEBP) qabul qilinadi");
    const id = randomUUID();
    await this.media.save("broadcast", id, body, image.ext);
    return { photo: `${id}.${image.ext}` };
  }

  async read(name: string): Promise<{ bytes: Buffer; type: string }> {
    if (!NAME.test(name)) throw new NotFoundException("Rasm topilmadi");
    const file = await this.media.read(`broadcast/${name}`).catch(() => null);
    if (!file) throw new NotFoundException("Rasm topilmadi. Qayta yuklang");
    return { bytes: file.body, type: file.type };
  }
}
