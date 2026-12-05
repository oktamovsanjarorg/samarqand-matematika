import { PrismaClient } from "@samarqand/db";
import { E2E_PREFIX, E2E_TG_MAX, E2E_TG_MIN } from "./telegram";

/** Brauzer testlari yaratgan foydalanuvchilar (audit yozuvlari bilan), "E2E " kurslari, tariflari, imtihon shablonlari va kartasini o'chiradi */
export default async function teardown() {
  const prisma = new PrismaClient();
  try {
    const where = { telegramId: { gte: BigInt(E2E_TG_MIN), lt: BigInt(E2E_TG_MAX) } };
    const users = await prisma.user.findMany({ where, select: { id: true } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where });
    const inCourse = { topic: { course: { title: { startsWith: E2E_PREFIX } } } };
    // Nomi "E2E " bilan boshlanmagan test ham (masalan nusxa: "49-hafta E2E ..."), agar E2E savollaridan tuzilgan bo'lsa
    const e2eTest = {
      OR: [{ title: { startsWith: E2E_PREFIX } }, { questions: { some: { question: inCourse } } }],
    };
    await prisma.weeklyTest.deleteMany({ where: e2eTest });
    await prisma.mockTest.deleteMany({ where: e2eTest });
    // T-099: E2E kontentidan o'chirilganlar axlat qutisida qolmasin
    const e2eCourse = { course: { title: { startsWith: E2E_PREFIX } } };
    const parents = [
      ...(await prisma.course.findMany({
        where: { title: { startsWith: E2E_PREFIX } },
        select: { id: true },
      })),
      ...(await prisma.topic.findMany({ where: e2eCourse, select: { id: true } })),
    ].map((r) => r.id);
    await prisma.trashItem.deleteMany({
      // T-260: ota-ona ulanishi nomi "Ota-ona → o'quvchi", prefiks o'rtada
      where: { OR: [{ title: { contains: E2E_PREFIX } }, { parentId: { in: parents } }] },
    });
    await prisma.question.deleteMany({ where: inCourse });
    await prisma.lesson.deleteMany({ where: inCourse });
    await prisma.topic.deleteMany({ where: { course: { title: { startsWith: E2E_PREFIX } } } });
    await prisma.course.deleteMany({ where: { title: { startsWith: E2E_PREFIX } } });
    // To'lovlar foydalanuvchi bilan o'chgan, endi "E2E " tariflari va test kartasi
    await prisma.plan.deleteMany({ where: { name: { startsWith: E2E_PREFIX } } });
    await prisma.examTemplate.deleteMany({ where: { name: { startsWith: E2E_PREFIX } } });
    await prisma.group.deleteMany({ where: { name: { startsWith: E2E_PREFIX } } });
    await prisma.offlineTest.deleteMany({ where: { title: { startsWith: E2E_PREFIX } } });
    const card = await prisma.appSetting.findUnique({ where: { key: "billing.card" } });
    if (JSON.stringify(card?.value ?? {}).includes(`"holder":"${E2E_PREFIX}`))
      await prisma.appSetting.delete({ where: { key: "billing.card" } });
  } finally {
    await prisma.$disconnect();
  }
}
