import type { Prisma } from "@samarqand/db";
import type { ThreadPerson } from "@samarqand/shared";
import { PERSON_SELECT, personName } from "../common/person";

/** Suhbat egasi: ismi, farzandlari (faqat tasdiqlangan ulanish) yoki o'z guruhi */
export const PEOPLE_SELECT = {
  id: true,
  role: true,
  phone: true,
  telegramId: true,
  isBlocked: true,
  firstName: true,
  lastName: true,
  student: { select: { fullName: true, group: { select: { name: true } } } },
  children: {
    where: { status: "APPROVED" },
    select: {
      student: {
        select: { group: { select: { name: true } }, user: { select: { id: true, ...PERSON_SELECT } } },
      },
    },
  },
} satisfies Prisma.UserSelect;

export type Person = Prisma.UserGetPayload<{ select: typeof PEOPLE_SELECT }>;

export function toPerson(u: Person): ThreadPerson {
  const name = personName(u);
  if (u.role !== "PARENT")
    return {
      userId: u.id,
      name,
      role: "STUDENT",
      students: [{ userId: u.id, name, groupName: u.student?.group?.name ?? null }],
    };
  return {
    userId: u.id,
    name,
    role: "PARENT",
    students: u.children.map(({ student: s }) => ({
      userId: s.user.id,
      name: personName(s.user),
      groupName: s.group?.name ?? null,
    })),
  };
}
