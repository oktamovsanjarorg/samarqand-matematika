import { Injectable } from "@nestjs/common";
import type { ParentApproveBody, ParentApproveResult } from "@samarqand/shared";
import { PERSON_SELECT, personName } from "../common/person";
import { PrismaService } from "../prisma/prisma.service";
import { staffIdOf } from "../students/staff-id";
import { AdminParentsService } from "./admin-parents.service";

/**
 * T-305: ustoz bot xabaridagi "✅ Tasdiqlash" tugmasini bosadi. Paneldagi tasdiqlash bilan bir xil amal
 * (audit, ota-ona va o'quvchiga xabar). Tugmani faqat "O'quvchilar" huquqi bor xodim bosa oladi
 */
@Injectable()
export class ParentApproveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly admin: AdminParentsService,
  ) {}

  async approve(body: ParentApproveBody): Promise<ParentApproveResult> {
    const actorId = await staffIdOf(this.prisma, body.from.id);
    if (!actorId) return { status: "forbidden" };
    const link = await this.prisma.parentLink.findUnique({
      where: { id: body.linkId },
      select: {
        status: true,
        parent: { select: PERSON_SELECT },
        student: { select: { user: { select: PERSON_SELECT } } },
      },
    });
    if (!link) return { status: "missing" };
    const names = {
      parent: personName(link.parent),
      student: personName(link.student.user),
    };
    // Boshqa xodim panelda allaqachon hal qilgan
    if (link.status !== "PENDING") return { status: "already", ...names, current: link.status };
    await this.admin.approve(actorId, body.linkId);
    return { status: "done", ...names };
  }
}
