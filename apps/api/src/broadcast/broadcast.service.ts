import { Injectable, NotFoundException } from "@nestjs/common";
import {
  textHtml,
  type BroadcastContent,
  type BroadcastInput,
  type BroadcastResult,
  targetGroups,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { personName } from "../common/person";
import { NotifyService } from "../notify/notify.service";
import type { PostMessage } from "../notify/post-sender";
import { PrismaService } from "../prisma/prisma.service";
import { BroadcastPhotos } from "./broadcast-photos.service";
import { audienceOf, type Recipient } from "./broadcast-recipients";

type Delivery = { userId: string; chatId: bigint | null; messageId: number | null };

/**
 * Ustozdan e'lon (T-116, T-362): qabul qilingan o'quvchilar va ularning tasdiqlangan ota-onalariga bot xabari.
 * Matnda faqat **qalin**, __kursiv__ va {ism} ishlaydi. Kimga yetgani saqlanadi: ko'rish va qaytarib olish uchun
 */
@Injectable()
export class BroadcastService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    private readonly audit: AuditService,
    private readonly photos: BroadcastPhotos,
  ) {}

  /** actorId null: rejalashtirilgan e'lonni yozgan xodim o'chgan (T-289) */
  async send(actorId: string | null, input: BroadcastInput): Promise<BroadcastResult> {
    const { text, audience } = input;
    const groupIds = targetGroups(input);
    const groupId = groupIds[0] ?? null;
    if (
      groupIds.length &&
      (await this.prisma.group.count({ where: { id: { in: groupIds } } })) < groupIds.length
    )
      throw new NotFoundException("Guruh topilmadi");
    const { people, offBot } = await audienceOf(this.prisma, input);
    if (input.dryRun) return { recipients: people.length, sent: 0, offBot };
    const photo = await this.photo(input);

    // Yozuv avval yaratiladi: yuborish yarmida server to'xtasa ham tarixda qoladi
    const row = await this.prisma.broadcast.create({
      data: {
        text,
        audience,
        groupId,
        groupIds,
        photo: input.photo ?? null,
        recipients: people.length,
        createdById: actorId,
      },
    });
    const done = await this.deliver(people, input, photo);
    const sent = done.filter((d) => d.messageId !== null).length;
    await this.prisma.$transaction([
      this.prisma.broadcastDelivery.createMany({ data: done.map((d) => ({ ...d, broadcastId: row.id })) }),
      this.prisma.broadcast.update({ where: { id: row.id }, data: { sent } }),
    ]);
    await this.audit.log({
      actorId,
      action: "broadcast.send",
      entity: "Broadcast",
      ...(groupId ? { entityId: groupId } : {}),
      data: { audience, groupId, groupIds, recipients: people.length, sent, text },
    });
    return { recipients: people.length, sent, offBot };
  }

  /** "Menga sinov": aynan ketadigan ko'rinishda, faqat yozayotgan ustozga. Tarixga tushmaydi */
  async test(actorId: string, input: BroadcastContent): Promise<{ sent: boolean }> {
    const me = await this.prisma.user.findUniqueOrThrow({
      where: { id: actorId },
      select: {
        id: true,
        telegramId: true,
        firstName: true,
        lastName: true,
        student: { select: { fullName: true } },
      },
    });
    const [d] = await this.deliver([me], input, await this.photo(input));
    return { sent: d?.messageId != null };
  }

  private photo(input: BroadcastContent): Promise<PostMessage["photo"]> {
    return input.photo ? this.photos.read(input.photo) : Promise.resolve(undefined);
  }

  /** Rasm birinchi yetgan odamga yuklanadi, qolganlariga Telegram'dagi nusxasi ketadi */
  private async deliver(
    people: Recipient[],
    input: BroadcastContent,
    photo: PostMessage["photo"],
  ): Promise<Delivery[]> {
    const button = input.appButton ? this.notify.appButton("📐 Ilovani ochish", "") : undefined;
    let image = photo;
    const one = async (p: Recipient): Promise<Delivery> => {
      const html = `📢 <b>Ustozdan eʼlon</b>\n\n${textHtml(input.text, personName(p))}`;
      const r = p.telegramId ? await this.notify.post(p.telegramId, { html, button, photo: image }) : null;
      if (r?.fileId) image = { fileId: r.fileId };
      return { userId: p.id, chatId: p.telegramId, messageId: r?.messageId ?? null };
    };
    const out: Delivery[] = [];
    let i = 0;
    for (; image && !("fileId" in image) && i < people.length; i++)
      out.push(await one(people[i] as Recipient));
    return [...out, ...(await Promise.all(people.slice(i).map(one)))];
  }
}
