import type { TransferFile, TransferRow } from "@samarqand/shared";

type Student = TransferRow<"students">;

const letters = (s: string | null) => (s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const digits = (s: string | null) => (s ?? "").replace(/\D/g, "");

/**
 * Bir odamning belgilari. Telegram bo'lsa faqat o'sha. Qo'lda kiritilganda (Telegram'siz) ism bilan birga raqam
 * yoki guruh ham bir xil bo'lishi shart: ismdoshlar va bitta raqamli aka-uka qo'shilib ketmasin
 */
function keysOf(s: Student): string[] {
  const name = letters(s.fullName);
  const group = s.groupId ?? s.lastGroup?.id;
  return [
    ...(s.telegramId ? [`tg:${s.telegramId}`] : []),
    ...(name && digits(s.phone) ? [`phone:${name}:${digits(s.phone)}`] : []),
    ...(name && group ? [`group:${name}:${group}`] : []),
  ];
}

/** O'chirilgan yozuv → shu odamning faylda qoladigan yozuvi: bazadagi hozirgisi, bo'lmasa eng oxirgi o'chirilgani */
function aliases(f: TransferFile): Map<string, string> {
  const owner = new Map<string, string>();
  const claim = (keys: string[], id: string) => keys.forEach((k) => owner.has(k) || owner.set(k, id));
  for (const s of f.students) if (!s.deletedAt) claim(keysOf(s), s.id);
  for (const p of [...f.parents.filter((x) => !x.deletedAt), ...f.others])
    if (p.telegramId) claim([`tg:${p.telegramId}`], p.id);
  const deleted = f.students
    .filter((s) => s.deletedAt)
    .sort((a, b) => Date.parse(b.deletedAt ?? "") - Date.parse(a.deletedAt ?? ""));
  const alias = new Map<string, string>();
  for (const s of deleted) {
    // Telegram'i boshqa odam ismi va raqami mos kelsa ham boshqa odam
    const keys = s.telegramId ? keysOf(s).slice(0, 1) : keysOf(s);
    const same = keys.map((k) => owner.get(k)).find((id) => id);
    if (same) alias.set(s.id, same);
    else claim(keysOf(s), s.id);
  }
  return alias;
}

/** Bir xil yozuv ikki marta chiqmasin: bazadagisi qoladi, o'chirilgan nusxasi tashlanadi */
function unique<T extends object>(rows: T[], key: (x: T) => string): T[] {
  const gone = (x: T) => "deletedAt" in x && !!x.deletedAt;
  const seen = new Map<string, T>();
  for (const x of rows) {
    const old = seen.get(key(x));
    if (!old || (gone(old) && !gone(x))) seen.set(key(x), x);
  }
  return [...seen.values()];
}

/**
 * T-410 (BR-E01): o'chirilib qayta qo'shilgan odam faylda bir marta chiqadi, o'chirilgan yozuvidagi to'lov, davomat
 * va yozishmalar hozirgi yozuviga o'tadi
 */
export function mergeDeleted(f: TransferFile): TransferFile {
  const alias = aliases(f);
  const to = (id: string) => alias.get(id) ?? id;
  const mine = <T extends { studentId: string }>(rows: T[]) =>
    rows.map((x) => ({ ...x, studentId: to(x.studentId) }));
  const users = <T extends { userId: string }>(rows: T[]) =>
    rows.map((x) => ({ ...x, userId: to(x.userId) }));
  const students = f.students.filter((s) => !alias.has(s.id));
  const known = new Set(students.map((s) => s.id));
  const id = (x: { id: string }) => x.id;
  return {
    ...f,
    students,
    parents: unique(
      mine(f.parents).map((p) => ({ ...p, id: to(p.id) })),
      (p) => `${p.id}:${p.studentId}`,
    ).filter((p) => !p.deletedAt || known.has(p.studentId)),
    payments: unique(mine(f.payments), id),
    subscriptions: unique(mine(f.subscriptions), id),
    followUps: unique(mine(f.followUps), id),
    attendance: unique(mine(f.attendance), (a) => `${a.studentId}:${a.groupId}:${a.date}`),
    // Egasi butunlay o'chgan natija ismi bilan qoladi
    results: unique(f.results, id).map((r) => {
      const owner = r.studentId && to(r.studentId);
      return { ...r, studentId: owner && known.has(owner) ? owner : null };
    }),
    messages: unique(users(f.messages), id),
    aiMessages: unique(users(f.aiMessages), id),
    deliveries: unique(users(f.deliveries), (d) => `${d.broadcastId}:${d.userId}`),
    // T-417: o'chirilgan o'quvchining test urinishlari va xodimning ish haqi ham hozirgi yozuviga o'tadi
    attempts: unique(mine(f.attempts), id),
    answers: unique(f.answers, (a) => `${a.attemptId}:${a.questionId}`),
    absences: unique(mine(f.absences), id),
    salaries: unique(
      f.salaries.map((s) => ({ ...s, staffId: to(s.staffId) })),
      id,
    ),
  };
}
