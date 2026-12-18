import { Injectable } from "@nestjs/common";
import type { MySchool } from "@samarqand/shared";
import { PrismaService } from "../prisma/prisma.service";
import { nextLesson } from "./next-lesson";

const DAY = 24 * 3600_000;

/** O'quvchi profili: guruh, ota-ona holati, davomat va keyingi dars (T-065) */
@Injectable()
export class MySchoolService {
  constructor(private readonly prisma: PrismaService) {}

  /** `staff`: ustoz kartasi uchun har belgida guruh ID'si ham qaytadi (o'quvchi va ota-onaga berilmaydi) */
  async get(userId: string, now = new Date(), staff = false): Promise<MySchool> {
    const p = await this.prisma.studentProfile.findUnique({
      where: { userId },
      select: {
        group: { select: { name: true, schedule: true, isActive: true } },
        parents: { where: { status: { in: ["APPROVED", "PENDING"] } }, select: { status: true } },
      },
    });
    const attendance = await this.prisma.attendance.findMany({
      where: { userId, date: { gte: new Date(now.getTime() - 30 * DAY) } },
      orderBy: { date: "desc" },
      select: { date: true, status: true, homework: true, note: true, groupId: staff },
    });
    const parents = p?.parents ?? [];
    const rows = attendance.map((a) => ({ ...a, date: a.date.toISOString().slice(0, 10) }));
    const group = p?.group ?? null;
    return {
      group: group && { name: group.name, schedule: group.schedule },
      parents: {
        approved: parents.filter((x) => x.status === "APPROVED").length,
        pending: parents.filter((x) => x.status === "PENDING").length,
      },
      attendance: rows,
      nextLesson: group?.isActive ? nextLesson(group.schedule, rows[0]?.date ?? null, now) : null,
    };
  }
}
