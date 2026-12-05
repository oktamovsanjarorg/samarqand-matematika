import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { normUzPhone, type StudentPhonesInput } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";

const BAD = "Telefon notoʻgʻri: 9 yoki 998 bilan 12 raqam boʻlsin";

function norm(raw: string | null): string | null {
  const text = raw?.trim();
  if (!text) return null;
  const phone = normUzPhone(text);
  if (!phone) throw new BadRequestException(`${BAD} (${text})`);
  return phone;
}

/**
 * T-280 (ustoz so'rovi 9): o'quvchi raqami va ustoz yozgan ota-ona raqamlari (ko'pi bilan 2 ta).
 * O'quvchi raqami noyob: boshqa odamda bo'lsa 409. Ota-ona raqami o'quvchining o'zinikiga teng bo'lmaydi.
 * Ota-ona raqami yozilsa, shu raqamli odam botga kirganda "ota-onasimisiz?" deb so'raladi (BR-S11)
 */
@Injectable()
export class StudentPhonesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async set(actorId: string, id: string, input: StudentPhonesInput): Promise<void> {
    const phone = norm(input.phone);
    const parents = [...new Set(input.parentPhones.map(norm).filter((p): p is string => !!p))];
    if (phone && parents.includes(phone))
      throw new BadRequestException("Ota-ona raqami oʻquvchinikidan boshqa boʻlsin");
    const u = await this.prisma.user.findFirst({
      where: { id, role: "STUDENT" },
      select: { phone: true, student: { select: { parentPhones: true } } },
    });
    if (!u?.student) throw new NotFoundException("Oʻquvchi topilmadi");
    if (phone && phone !== u.phone) {
      const other = await this.prisma.user.findFirst({
        where: { phone, id: { not: id } },
        select: { role: true, firstName: true, student: { select: { fullName: true } } },
      });
      if (other)
        throw new ConflictException(
          other.role === "STUDENT"
            ? `Bu raqam boshqa oʻquvchida: ${other.student?.fullName ?? other.firstName}`
            : "Bu raqam xodim yoki ota-onaga tegishli",
        );
    }
    await this.prisma.user.update({
      where: { id },
      data: { phone, student: { update: { parentPhones: parents } } },
    });
    await this.audit.log({
      actorId,
      action: "student.phones",
      entity: "User",
      entityId: id,
      data: { phone: phone !== u.phone, parents: parents.length },
    });
  }
}
