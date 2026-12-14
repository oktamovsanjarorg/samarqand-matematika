import { type BeforeApplicationShutdown, ForbiddenException, Injectable, Logger } from "@nestjs/common";
import { STAFF_ROLES, type RoleName } from "@samarqand/shared";
import { AccessService } from "../access/access.service";
import { esc, NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import type { RegradeChange } from "./quick-regrade";
import { resultOpen } from "./quick-views";

const fmt = (d: Date) =>
  d.toLocaleString("uz-UZ", {
    timeZone: "Asia/Tashkent",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

const num = (n: number) => String(n).replace(".", ",");

/** "Ball: 0 → 1 (7 dan)"; maksimal ball ham o'zgargan bo'lsa ikkalasi yoziladi */
function scoreLine({ before, after }: RegradeChange): string {
  const was = before.maxScore === after.maxScore ? "" : ` (${num(before.maxScore)} dan)`;
  return `Ball: ${num(before.score)}${was} → <b>${num(after.score)}</b> (${num(after.maxScore)} dan)`;
}

/** Kimga ochiladi (BR-QT05): tanlangan guruh a'zolari (bo'sh = hamma), to'liq kirishi borlar */
@Injectable()
export class QuickAudience implements BeforeApplicationShutdown {
  private readonly log = new Logger("QuickAudience");
  /** T-385: test bo'yicha navbat — xabarlar ketma-ket, saqlash so'rovini kutdirmaydi */
  private readonly queues = new Map<string, Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly notify: NotifyService,
  ) {}

  async studentIds(groupIds: string[]): Promise<string[]> {
    const full = await this.access.fullAccessStudentIds();
    if (!groupIds.length) return full;
    const inGroups = await this.prisma.studentProfile.findMany({
      where: { userId: { in: full }, groupId: { in: groupIds } },
      select: { userId: true },
    });
    return inGroups.map((p) => p.userId);
  }

  /** Xodim har testni ko'radi (sinab ko'rish uchun); o'quvchi faqat o'ziga ochilganini */
  async canSee(userId: string, role: RoleName, groupIds: string[]): Promise<boolean> {
    if (STAFF_ROLES.includes(role)) return true;
    if (!(await this.access.hasFullAccess(userId, role))) return false;
    if (!groupIds.length) return true;
    const p = await this.prisma.studentProfile.findUnique({ where: { userId }, select: { groupId: true } });
    if (p?.groupId && groupIds.includes(p.groupId)) return true;
    // T-351: o'quvchi ko'rinishidagi xodim guruhga ochilgan testni ham ko'radi
    return this.access.isStaff(userId);
  }

  async assertSee(userId: string, role: RoleName, groupIds: string[]): Promise<void> {
    if (!(await this.canSee(userId, role, groupIds)))
      throw new ForbiddenException("Bu test sizga ochilmagan");
  }

  /** Nashr qilinganda bir marta: "Yangi test" xabari, Mini App'da testni ochadigan tugma bilan */
  async announce(testId: string): Promise<number> {
    const claimed = await this.prisma.quickTest.updateMany({
      where: { id: testId, announcedAt: null },
      data: { announcedAt: new Date() },
    });
    if (!claimed.count) return 0;
    const t = await this.prisma.quickTest.findUniqueOrThrow({ where: { id: testId } });
    const ids = await this.studentIds(t.groupIds);
    const lines = [`📝 Yangi test: <b>${esc(t.title)}</b>`, `${t.questionCount} ta savol`];
    if (t.durationMin) lines[1] += ` · ${t.durationMin} daqiqa`;
    if (t.opensAt) lines.push(`Ochiladi: ${fmt(t.opensAt)}`);
    if (t.closesAt) lines.push(`Yopiladi: ${fmt(t.closesAt)}`);
    const open = this.notify.appButton("Testni ochish", `quick/${testId}`);
    const sent = await Promise.all(ids.map((u) => this.notify.toUser(u, lines.join("\n"), open)));
    return sent.filter(Boolean).length;
  }

  /**
   * BR-QT03: kalit yoki bo'lim tuzatilib balli o'zgargan o'quvchiga "natija yangilandi" (T-341).
   * Natija hali yopiq bo'lsa (BR-QT01) yoki test endi unga ochiq bo'lmasa xabar bormaydi.
   */
  /**
   * T-385: "natija yangilandi" xabarlari fonda ketadi. Katta guruhda Telegram cheklovi (sekundiga ~30)
   * tufayli yuborish soniyalar oladi; ustozning saqlash so'rovi buni kutmaydi.
   */
  queueRegraded(testId: string, changes: RegradeChange[]): void {
    if (!changes.length) return;
    const next = (this.queues.get(testId) ?? Promise.resolve())
      .then(async () => {
        await this.regraded(testId, changes);
      })
      .catch((e: unknown) =>
        this.log.error(`Natija xabari yuborilmadi: ${e instanceof Error ? e.name : "xato"}`),
      );
    this.queues.set(testId, next);
    void next.then(() => {
      if (this.queues.get(testId) === next) this.queues.delete(testId);
    });
  }

  /** Navbatdagi barcha xabarlar yuborilib bo'lishini kutadi (testlar uchun ham) */
  async settled(): Promise<void> {
    await Promise.all(this.queues.values());
  }

  /** Yangilanishda (deploy) navbatdagi xabarlar yo'qolmasin */
  beforeApplicationShutdown() {
    return this.settled();
  }

  async regraded(testId: string, changes: RegradeChange[]): Promise<number> {
    if (!changes.length) return 0;
    const t = await this.prisma.quickTest.findUniqueOrThrow({ where: { id: testId } });
    if (!resultOpen(t, new Date())) return 0;
    const audience = new Set(await this.studentIds(t.groupIds));
    const open = this.notify.appButton("Natijani koʻrish", `quick/${testId}`);
    const sent = await Promise.all(
      changes
        .filter((c) => audience.has(c.userId))
        .map((c) => {
          const lines = [
            `🔄 Natijangiz yangilandi: <b>${esc(t.title)}</b>`,
            "Ustoz testni tuzatdi, javoblaringiz qayta tekshirildi.",
            scoreLine(c),
          ];
          return this.notify.toUser(c.userId, lines.join("\n"), open);
        }),
    );
    return sent.filter(Boolean).length;
  }
}
