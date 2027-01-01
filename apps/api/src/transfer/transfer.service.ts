import { Injectable } from "@nestjs/common";
import {
  transferCounts,
  transferFile,
  type TransferCounts,
  type TransferDownload,
  type TransferFile,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { mergeDeleted } from "./transfer-merge";
import { TRANSFER_SQL } from "./transfer.sql";

export const tashkentDay = (iso: string) =>
  new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Tashkent" });

/** T-408 (BR-E01): hamma ma'lumot bitta faylda (Excel'ni panel yasaydi). Bazadan faqat o'qiydi, serverda saqlanmaydi */
@Injectable()
export class TransferService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async counts(): Promise<TransferCounts> {
    return transferCounts(await this.read());
  }

  async download(actorId: string): Promise<TransferDownload> {
    const file = await this.read();
    const counts = transferCounts(file);
    // Avval jurnal: yozuvsiz fayl berilmaydi
    await this.audit.log({ actorId, action: "transfer.download", entity: "Transfer", data: { ...counts } });
    return { name: `malumotlar-${tashkentDay(file.exportedAt)}`, counts, file };
  }

  /** Baza darajasida ham faqat o'qish; 10 soniyadan oshsa to'xtaydi, ilova ishiga xalaqit bermaydi */
  private async read(): Promise<TransferFile> {
    const [, , , rows] = await this.prisma.$transaction([
      this.prisma.$executeRaw`SET TRANSACTION READ ONLY`,
      this.prisma.$executeRaw`SET LOCAL statement_timeout = '10s'`,
      // So'rov uzun, ma'lumot kam: JIT kompilyatsiyasi soniyalab cho'zilib, chegaraga urilardi (T-417)
      this.prisma.$executeRaw`SET LOCAL jit = off`,
      this.prisma.$queryRaw<{ file: unknown }[]>(TRANSFER_SQL),
    ]);
    const parsed = transferFile.safeParse(rows[0]?.file);
    if (parsed.success) return mergeDeleted(parsed.data);
    // Logga qiymat emas, faqat joyi yoziladi: faylda ism va raqamlar bor
    const at = parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")} (${i.code})`);
    throw new Error(`Maʼlumotlar fayli shaklga mos emas: ${at.join(", ")}`);
  }
}
