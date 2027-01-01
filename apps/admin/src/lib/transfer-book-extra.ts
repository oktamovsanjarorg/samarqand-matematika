import {
  BROADCAST_AUDIENCE_LABELS,
  FOLLOW_UP_LABELS,
  type TransferFile,
  type TransferRow,
} from "@samarqand/shared";
import { byKeys, col, day, tech, time, yes, type Look, type Section } from "./transfer-format";

/** T-410: qolgan varaqlar. Yozuvi yo'q bo'lim uchun varaq ochilmaydi */
function messagesSheet(f: TransferFile, look: Look): Section {
  const from = (m: TransferRow<"messages">, name: string) => {
    if (m.direction === "IN") return name;
    return m.bot ? "Bot (avtomatik)" : (m.authorId && look.student(m.authorId).name) || "Ustoz";
  };
  return {
    name: "Yozishmalar",
    days: f.messages.map((m) => day(m.createdAt)),
    note: `Shundan ${f.messages.filter((m) => m.bot).length} tasi botning avtomatik xabari`,
    columns: [
      ...[col("Suhbatdosh"), col("Kimligi"), col("Kimdan"), col("Kimga"), col("Sana", "date"), col("Vaqt")],
      ...[col("Matn", "long"), col("Yetib bordi"), col("Oʻchirilgan sana", "date")],
      ...tech("id", "userId", "authorId", "direction", "bot", "createdAt", "deletedAt", "handledAt"),
    ],
    rows: f.messages
      .map((m) => ({ m, name: look.student(m.userId).name }))
      .sort(
        byKeys(
          (x) => x.name,
          (x) => x.m.userId,
          (x) => Date.parse(x.m.createdAt),
        ),
      )
      .map(({ m, name }) => [
        ...[name, look.kind(m.userId), from(m, name), m.direction === "IN" ? "Ustoz" : name],
        ...[day(m.createdAt), time(m.createdAt), m.text, yes(m.delivered), day(m.deletedAt)],
        ...[m.id, m.userId, m.authorId, m.direction, yes(m.bot), m.createdAt, m.deletedAt],
        m.handledAt,
      ]),
  };
}

function broadcastSheets(f: TransferFile, look: Look): Section[] {
  const list = [...f.broadcasts].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const sent = new Map(list.map((b) => [b.id, b]));
  return [
    {
      name: "Eʼlonlar",
      days: list.map((b) => day(b.createdAt)),
      columns: [
        ...[
          col("Sana", "date"),
          col("Vaqt"),
          col("Kimga"),
          col("Guruhlar"),
          col("Matn", "long"),
          col("Rasm"),
        ],
        ...[
          col("Oluvchilar", "int"),
          col("Yetib bordi", "int"),
          col("Yuborgan"),
          col("Qaytarib olingan", "date"),
        ],
        ...tech("id", "audience", "createdAt", "recalledAt", "groupIds"),
      ],
      rows: list.map((b) => [
        ...[day(b.createdAt), time(b.createdAt), BROADCAST_AUDIENCE_LABELS[b.audience]],
        ...[b.groups.join(", ") || "Hamma guruh", b.text, b.photo ? "rasm" : null, b.recipients, b.sent],
        ...[b.author, day(b.recalledAt), b.id, b.audience, b.createdAt, b.recalledAt],
        b.groupIds.join(","),
      ]),
    },
    {
      name: "Eʼlon oluvchilar",
      days: f.deliveries.map((d) => day(sent.get(d.broadcastId)?.createdAt ?? null)),
      note: "Har eʼlon kimga yetgani; eski eʼlonlarda bu roʻyxat saqlanmagan boʻlishi mumkin",
      columns: [
        ...[col("Eʼlon sanasi", "date"), col("Eʼlon"), col("Kimga"), col("Kimligi"), col("Yetib bordi")],
        ...tech("broadcastId", "userId"),
      ],
      rows: f.deliveries
        .map((d) => ({ d, b: sent.get(d.broadcastId), name: look.student(d.userId).name }))
        .sort(
          byKeys(
            (x) => x.b?.createdAt ?? "",
            (x) => x.name,
          ),
        )
        .map(({ d, b, name }) => [
          ...[day(b?.createdAt ?? null), b?.text.slice(0, 40) ?? null, name, look.kind(d.userId)],
          ...[yes(d.delivered), d.broadcastId, d.userId],
        ]),
    },
  ];
}

function aiSheet(f: TransferFile, look: Look): Section {
  const start = new Map<string, number>();
  for (const m of f.aiMessages) {
    const at = Date.parse(m.createdAt);
    start.set(m.chatId, Math.min(at, start.get(m.chatId) ?? at));
  }
  return {
    name: "AI suhbatlar",
    days: f.aiMessages.map((m) => day(m.createdAt)),
    note: `${start.size} ta suhbat; ochilib, hech narsa yozilmaganlari kirmagan`,
    columns: [
      ...[col("Oʻquvchi"), col("Kim yozgan"), col("Sana", "date"), col("Vaqt"), col("Matn", "long")],
      ...[col("Rasm"), col("Oʻchirilgan sana", "date")],
      ...tech("id", "chatId", "userId", "role", "createdAt", "deletedAt", "mode", "questionId", "attemptId"),
      ...tech("chatCreatedAt"),
    ],
    rows: f.aiMessages
      .map((m) => ({ m, name: look.student(m.userId).name }))
      .sort(
        byKeys(
          (x) => x.name,
          (x) => x.m.userId,
          (x) => start.get(x.m.chatId) ?? 0,
          (x) => x.m.chatId,
          (x) => Date.parse(x.m.createdAt),
        ),
      )
      .map(({ m, name }) => [
        ...[name, m.role === "USER" ? "Oʻquvchi" : "AI yordamchi", day(m.createdAt), time(m.createdAt)],
        ...[m.text, m.photo ? "rasm" : null, day(m.deletedAt)],
        ...[m.id, m.chatId, m.userId, m.role, m.createdAt, m.deletedAt],
        ...[m.mode, m.questionId, m.attemptId, m.chatCreatedAt],
      ]),
  };
}

function subscriptionsSheet(f: TransferFile, look: Look): Section {
  const now = Date.parse(f.exportedAt);
  const status = (s: TransferRow<"subscriptions">) => {
    if (s.deletedAt) return "Oʻchirilgan";
    if (Date.parse(s.startsAt) > now) return "Hali boshlanmagan";
    return Date.parse(s.endsAt) > now ? "Amalda" : "Tugagan";
  };
  return {
    name: "Obunalar",
    days: f.subscriptions.flatMap((s) => [day(s.startsAt), day(s.endsAt)]),
    note: "Toʻlov ochgan davrlar: birinchi davr boshidan oxirgi davr oxirigacha",
    columns: [
      ...[col("Oʻquvchi"), col("Guruh"), col("Tarif"), col("Boshlanishi", "date"), col("Tugashi", "date")],
      ...[col("Holati"), col("Toʻlov bilan"), col("Oʻchirilgan sana", "date")],
      ...tech("id", "studentId", "paymentId", "startsAt", "endsAt", "deletedAt", "createdAt"),
    ],
    rows: f.subscriptions
      .map((s) => ({ s, student: look.student(s.studentId) }))
      .sort(
        byKeys(
          (x) => x.student.group,
          (x) => x.student.name,
          (x) => x.s.studentId,
          (x) => Date.parse(x.s.startsAt),
        ),
      )
      .map(({ s, student }) => [
        ...[student.name, student.group, s.plan, day(s.startsAt), day(s.endsAt), status(s)],
        ...[yes(!!s.paymentId), day(s.deletedAt)],
        ...[s.id, s.studentId, s.paymentId, s.startsAt, s.endsAt, s.deletedAt, s.createdAt],
      ]),
  };
}

function followUpsSheet(f: TransferFile, look: Look): Section {
  return {
    name: "Qarz yozuvlari",
    days: f.followUps.map((x) => day(x.createdAt)),
    note: "Toʻlamaganlar bilan ishlash: qoʻngʻiroq, vaʼda, sabab, eslatma",
    columns: [
      ...[col("Oʻquvchi"), col("Guruh"), col("Sana", "date"), col("Turi"), col("Izoh")],
      ...[col("Vaʼda qilgan kuni", "date"), col("Yozgan"), col("Oʻchirilgan sana", "date")],
      ...tech("id", "studentId", "kind", "createdAt", "deletedAt"),
    ],
    rows: f.followUps.map((x) => {
      const student = look.student(x.studentId);
      return [
        ...[student.name, student.group, day(x.createdAt), FOLLOW_UP_LABELS[x.kind], x.note, x.promisedAt],
        ...[x.author, day(x.deletedAt), x.id, x.studentId, x.kind, x.createdAt, x.deletedAt],
      ];
    }),
  };
}

const lessonsSheet = (f: TransferFile): Section => ({
  name: "Darslar",
  days: f.lessons.map((l) => day(l.createdAt)),
  columns: [
    ...[col("Kurs"), col("Mavzu"), col("Dars"), col("Matni", "long"), col("Video")],
    ...[col("Bepul"), col("Eʼlon qilingan"), col("Yaratilgan", "date"), col("Oʻchirilgan sana", "date")],
    ...tech("id", "createdAt", "courseId", "topicId", "courseText", "announcedAt", "deletedAt"),
    ...tech("courseCreatedAt", "topicCreatedAt"),
  ],
  rows: f.lessons.map((l) => [
    ...[l.course, l.topic, l.title, l.body, l.videoUrl, l.isFree === null ? null : yes(l.isFree)],
    ...[yes(l.isPublished), day(l.createdAt), day(l.deletedAt), l.id, l.createdAt],
    ...[l.courseId, l.topicId, l.courseText, l.announcedAt, l.deletedAt],
    ...[l.courseCreatedAt, l.topicCreatedAt],
  ]),
});

/** Hali yuborilmagan e'lonlar: nusxada o'zi yuborilib ketmasligi kerak */
const plannedSheet = (f: TransferFile): Section => ({
  name: "Rejadagi eʼlonlar",
  days: f.plannedBroadcasts.map((b) => day(b.sendAt)),
  note: "Belgilangan vaqtda yuborilishi kerak boʻlgan, hali yuborilmagan eʼlonlar",
  columns: [
    ...[col("Yuborish sanasi", "date"), col("Vaqt"), col("Kimga"), col("Guruhlar"), col("Matn", "long")],
    ...[col("Rasm"), col("Yozgan"), col("Oʻchirilgan sana", "date")],
    ...tech("id", "audience", "sendAt", "groupIds", "appButton", "createdAt", "deletedAt"),
  ],
  rows: f.plannedBroadcasts.map((b) => [
    ...[day(b.sendAt), time(b.sendAt), BROADCAST_AUDIENCE_LABELS[b.audience]],
    ...[b.groups.join(", ") || "Hamma guruh", b.text, b.photo ? "rasm" : null, b.author, day(b.deletedAt)],
    ...[b.id, b.audience, b.sendAt, b.groupIds.join(","), yes(b.appButton), b.createdAt, b.deletedAt],
  ]),
});

const plansSheet = (f: TransferFile): Section => ({
  name: "Tariflar",
  days: f.plans.map((p) => day(p.createdAt)),
  columns: [
    ...[col("Tarif"), col("Narxi, soʻm", "int"), col("Necha kunga", "int"), col("Izoh"), col("Faol")],
    ...[col("Yaratilgan", "date"), ...tech("id", "createdAt")],
  ],
  rows: f.plans.map((p) => [
    ...[
      p.name,
      p.priceUzs,
      p.durationDays,
      p.description,
      yes(p.isActive),
      day(p.createdAt),
      p.id,
      p.createdAt,
    ],
  ]),
});

const salariesSheet = (f: TransferFile): Section => ({
  name: "Ish haqi",
  days: f.salaries.map((s) => day(s.paidAt)),
  columns: [
    ...[col("Yordamchi"), col("Oy"), col("Summa, soʻm", "int"), col("Toʻlangan kun", "date"), col("Izoh")],
    ...[col("Holati"), col("Bergan"), col("Oʻchirilgan sana", "date")],
    ...tech("id", "paidAt", "staffId", "deletedAt"),
  ],
  rows: f.salaries.map((s) => [
    ...[s.staff, s.month, s.amount, day(s.paidAt), s.note, s.deletedAt ? "Bekor qilingan" : "Berilgan"],
    ...[s.paidBy, day(s.deletedAt), s.id, s.paidAt, s.staffId, s.deletedAt],
  ]),
});

export function extraSections(f: TransferFile, look: Look): Section[] {
  return [
    ...[subscriptionsSheet(f, look), followUpsSheet(f, look), messagesSheet(f, look), aiSheet(f, look)],
    ...[...broadcastSheets(f, look), plannedSheet(f), lessonsSheet(f), plansSheet(f), salariesSheet(f)],
  ].filter((s) => s.rows.length);
}
