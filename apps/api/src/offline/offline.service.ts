import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import {
  ERROR_CODES,
  offlineSections,
  parseOfflineFile,
  type AdminOfflineTestDetail,
  type AdminOfflineTestRow,
  type OfflineFile,
  type OfflineImportInput,
  type OfflinePreview,
  type OfflinePreviewInput,
  type OfflineScoring,
  type OfflineSection,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { personName, PERSON_SELECT } from "../common/person";
import { offlineFormula } from "../common/formula";
import { PrismaService } from "../prisma/prisma.service";
import { trashRecord } from "../trash/trash-people";
import { findOffline } from "./offline-find";
import { matchRows, type Candidate } from "./offline-match";
import { pastMatches } from "./offline-past";
import { scoreBy } from "./offline-scoring";
import { OfflineRankingService } from "./offline-ranking.service";
import { OfflineTemplate } from "./offline-template";
import {
  asRasch,
  asSections,
  ranked,
  RESULT_ORDER,
  RESULT_SELECT,
  stats,
  TEST_SELECT,
  toRow,
} from "./offline-views";

/** T-388: qayta biriktirishda kerak bo'ladigan qator maydonlari */
const ROW = { id: true, userId: true, notifiedAt: true, name: true, line: true } as const;

/** Ustozning oxirgi fan bo'limlari: keyingi importda taklif qilinadi */
const SECTIONS_KEY = "offline.sections";

/** Offline test (T-181, BR-G04): fayl → oldindan ko'rish → saqlash, tahlil, biriktirish, fan bo'limlari */
@Injectable()
export class OfflineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly template: OfflineTemplate,
    private readonly ranking: OfflineRankingService,
  ) {}

  private parse(csv: string): OfflineFile {
    try {
      return parseOfflineFile(csv);
    } catch (e) {
      throw new BadRequestException(e instanceof Error ? e.message : "Fayl oʻqilmadi");
    }
  }

  private async graded(csv: string, groupIds: string[], scoring: OfflineScoring, formula?: number) {
    const file = this.parse(csv);
    const { rasch, rows, scaleMax } = scoreBy(
      scoring,
      file.rows.map((r) => r.answers),
      await this.template.get(),
      formula,
    );
    const scored = file.rows.flatMap((r, i) => {
      const sc = rows[i];
      return sc ? [{ ...r, ...sc }] : [];
    });
    const [people, past] = await Promise.all([this.candidates(groupIds), pastMatches(this.prisma)]);
    return { file, scaleMax, rasch, rows: matchRows(scored, people, past) };
  }

  async preview({ csv, groupIds, scoring, date }: OfflinePreviewInput): Promise<OfflinePreview> {
    const formula = date ? offlineFormula(date) : undefined;
    const { file, scaleMax, rasch, rows } = await this.graded(csv, groupIds, scoring, formula);
    return {
      format: file.format,
      exam: file.exam,
      questionCount: file.questionCount,
      fileSections: file.sections,
      savedSections: await this.savedSections(file.questionCount),
      scoring,
      scaleMax,
      calibrated: rasch.calibrated,
      rows: rows.map((r) => ({
        line: r.line,
        name: r.name,
        phone: r.phone,
        correct: r.correct,
        percent: r.percent,
        score: r.score,
        grade: r.grade,
        match: r.match,
      })),
    };
  }

  async create(actorId: string, input: OfflineImportInput): Promise<AdminOfflineTestDetail> {
    const groupIds = [...new Set(input.groupIds)];
    if ((await this.prisma.group.count({ where: { id: { in: groupIds } } })) !== groupIds.length)
      throw new NotFoundException("Guruh topilmadi");
    const formula = offlineFormula(input.date);
    const { file, scaleMax, rasch, rows } = await this.graded(input.csv, groupIds, input.scoring, formula);
    const sections = this.checkSections(
      input.sections.length ? input.sections : file.sections,
      file.questionCount,
    );
    const created = await this.prisma.offlineTest.create({
      data: {
        title: input.title,
        date: new Date(`${input.date}T00:00:00Z`),
        groupId: groupIds[0] ?? null,
        groupIds,
        format: file.format,
        questionCount: file.questionCount,
        sections,
        rasch: rasch as unknown as Prisma.InputJsonValue,
        scaleMax,
        scoring: input.scoring,
        formula,
        createdById: actorId,
        results: {
          create: rows.map(({ match, ...r }) => ({ ...r, userId: match?.userId ?? null })),
        },
      },
      select: { id: true },
    });
    if (input.sections.length) await this.saveSections(file.questionCount, input.sections);
    const matched = rows.filter((r) => r.match).length;
    await this.audit.log({
      actorId,
      action: "offline.import",
      entity: "OfflineTest",
      entityId: created.id,
      data: { rows: rows.length, matched },
    });
    return this.get(created.id);
  }

  async list(): Promise<AdminOfflineTestRow[]> {
    const tests = await this.prisma.offlineTest.findMany({
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      select: { ...TEST_SELECT, results: { select: { userId: true, percent: true, score: true } } },
      take: 200,
    });
    const names = await this.groupNames(tests.flatMap((t) => t.groupIds));
    return tests.map((t) => toRow(t, t.results, names));
  }

  async get(id: string): Promise<AdminOfflineTestDetail> {
    const t = await this.prisma.offlineTest.findUnique({
      where: { id },
      select: {
        ...TEST_SELECT,
        format: true,
        sections: true,
        rasch: true,
        results: { orderBy: [...RESULT_ORDER], select: RESULT_SELECT },
      },
    });
    if (!t) throw new NotFoundException("Test topilmadi");
    const rows = ranked(t.results);
    const sections = asSections(t.sections);
    const grades = (await this.template.get()).grades.map((g) => g.label);
    return {
      ...toRow(t, rows, await this.groupNames(t.groupIds)),
      format: t.format === "omr" ? "omr" : "matrix",
      sections,
      rasch: asRasch(t.rasch, t.questionCount),
      stats: stats(rows, sections, grades, t.questionCount),
      rows,
    };
  }

  /** Fan bo'limlarini keyin tahrirlash: ball o'zgarmaydi, faqat bo'limlar bo'yicha hisob */
  async setSections(actorId: string, id: string, sections: OfflineSection[]) {
    const t = await this.prisma.offlineTest.findUnique({ where: { id }, select: { questionCount: true } });
    if (!t) throw new NotFoundException("Test topilmadi");
    const list = this.checkSections(sections, t.questionCount);
    await this.prisma.offlineTest.update({ where: { id }, data: { sections: list } });
    if (list.length) await this.saveSections(t.questionCount, list);
    await this.audit.log({ actorId, action: "offline.sections", entity: "OfflineTest", entityId: id });
    return this.get(id);
  }

  /** Qatorni o'quvchiga qo'lda biriktirish yoki ajratish; bir o'quvchi bitta qatorda */
  /**
   * Qatorga o'quvchi biriktirish, boshqasiga o'tkazish yoki ajratish (T-263, T-388). O'quvchi shu testda
   * boshqa qatorda bo'lsa — RESULT_TAKEN; `swap` bilan ikki qator o'quvchilari almashadi (bir testda bitta natija).
   * Natija allaqachon yuborilgan bo'lsa: avvalgi o'quvchi va ota-onasiga tuzatish, yangisiga natija boradi.
   */
  async match(
    actorId: string,
    id: string,
    resultId: string,
    { userId, swap = false }: { userId: string | null; swap?: boolean },
  ) {
    const r = await this.prisma.offlineResult.findFirst({
      where: { id: resultId, offlineTestId: id },
      select: ROW,
    });
    if (!r) throw new NotFoundException("Qator topilmadi");
    if (r.userId === userId) return this.get(id);
    const other = userId ? await this.takenBy(id, resultId, userId) : null;
    if (other && !swap)
      throw new BadRequestException({
        code: ERROR_CODES.RESULT_TAKEN,
        message: `Bu oʻquvchi ${other.line}-qatorga («${other.name}») biriktirilgan`,
      });
    await this.prisma.$transaction([
      this.prisma.offlineResult.update({ where: { id: r.id }, data: { userId, notifiedAt: null } }),
      ...(other
        ? [
            this.prisma.offlineResult.update({
              where: { id: other.id },
              data: { userId: r.userId, notifiedAt: null },
            }),
          ]
        : []),
    ]);
    await this.audit.log({
      actorId,
      action: "offline.match",
      entity: "OfflineTest",
      entityId: id,
      // T-263: qayta biriktirilsa avvalgi o'quvchi "prev" da qoladi; T-388: almashtirilgan qator
      data: { resultId, userId, prev: r.userId, ...(other ? { swappedWith: other.id } : {}) },
    });
    await this.ranking.correctSent(actorId, id, [r, ...(other ? [other] : [])]);
    return this.get(id);
  }

  private async takenBy(id: string, resultId: string, userId: string) {
    if (!(await this.prisma.user.count({ where: { id: userId, role: "STUDENT" } })))
      throw new BadRequestException("Oʻquvchi topilmadi");
    return this.prisma.offlineResult.findFirst({
      where: { offlineTestId: id, userId, NOT: { id: resultId } },
      select: ROW,
    });
  }

  /** T-267: o'quvchini barcha testlardan qidirish */
  find(q: string) {
    return findOffline(this.prisma, q);
  }

  /** T-260: natijalari bilan axlat qutisiga tushadi, istalgan payt tiklanadi (BR-C06) */
  async remove(actorId: string, id: string) {
    await this.prisma.$transaction(async (tx) => {
      const test = await tx.offlineTest.findUnique({
        where: { id },
        include: { results: true, absences: true },
      });
      if (!test) throw new NotFoundException("Test topilmadi");
      const { results, absences, ...row } = test;
      const title = `${row.title} (${row.date.toISOString().slice(0, 10)})`;
      const data = { test: row, results, absences };
      await trashRecord(tx, {
        actorId,
        entity: "OfflineTest",
        entityId: id,
        title,
        parentId: row.groupId,
        data,
      });
      await tx.offlineTest.delete({ where: { id } });
    });
    await this.audit.log({ actorId, action: "offline.delete", entity: "OfflineTest", entityId: id });
  }

  private checkSections(list: OfflineSection[], questionCount: number): OfflineSection[] {
    const parsed = offlineSections.safeParse(list);
    if (!parsed.success)
      throw new BadRequestException(parsed.error.issues[0]?.message ?? "Boʻlimlar notoʻgʻri");
    const big = parsed.data.flatMap((s) => s.questions).find((q) => q > questionCount);
    if (big !== undefined)
      throw new BadRequestException(`Testda ${questionCount} ta savol, ${big}-savol yoʻq`);
    return parsed.data;
  }

  private async savedSections(questionCount: number): Promise<OfflineSection[] | null> {
    const row = await this.prisma.appSetting.findUnique({ where: { key: SECTIONS_KEY } });
    const v = row?.value as { questionCount?: number; sections?: unknown } | undefined;
    if (v?.questionCount !== questionCount) return null;
    const parsed = offlineSections.safeParse(v.sections);
    return parsed.success && parsed.data.length ? parsed.data : null;
  }

  private async saveSections(questionCount: number, sections: OfflineSection[]) {
    const value = { questionCount, sections };
    await this.prisma.appSetting.upsert({
      where: { key: SECTIONS_KEY },
      create: { key: SECTIONS_KEY, value },
      update: { value },
    });
  }

  private async groupNames(ids: string[]): Promise<Map<string, string>> {
    if (!ids.length) return new Map();
    const gs = await this.prisma.group.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, name: true },
    });
    return new Map(gs.map((g) => [g.id, g.name]));
  }

  private async candidates(groupIds: string[]): Promise<Candidate[]> {
    const users = await this.prisma.user.findMany({
      where: { role: "STUDENT" },
      select: {
        id: true,
        phone: true,
        ...PERSON_SELECT,
        student: { select: { fullName: true, groupId: true } },
      },
    });
    return users.map((u) => ({
      id: u.id,
      name: personName(u),
      phone: u.phone,
      inGroup: !!u.student?.groupId && groupIds.includes(u.student.groupId),
    }));
  }
}
