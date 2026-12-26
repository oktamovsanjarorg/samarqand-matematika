import { Prisma } from "@samarqand/db";
import { NAME, safeText, trashed } from "./transfer-history.sql";

/** T-410: qolgan bo'limlar: yozishma, e'lon, AI suhbat, obuna, qarz yozuvlari, onlayn test, dars, ish haqi */
const SUBSCRIPTIONS = Prisma.sql`
  select b.id, b."userId" as "studentId", b."paymentId", p.name as plan, b."startsAt", b."endsAt",
    null::timestamptz as "deletedAt" from "Subscription" b left join "Plan" p on p.id = b."planId"
  union all
  select x->>'id', b.id, x->>'paymentId', p.name, (x->>'startsAt')::timestamptz, (x->>'endsAt')::timestamptz, b.at
  from ${trashed("subscriptions", "x")} left join "Plan" p on p.id = x->>'planId'
  union all
  select x->>'id', x->>'userId', x->>'paymentId', p.name, (x->>'startsAt')::timestamptz, (x->>'endsAt')::timestamptz,
    t."deletedAt"
  from "TrashItem" t cross join lateral (select t.data->'subscription' as x) c
    left join "Plan" p on p.id = c.x->>'planId' where t.entity = 'Subscription'`;

const FOLLOW_UPS = Prisma.sql`
  select f.id, f."userId" as "studentId", f.kind::text, f.note, f."promisedAt", ${NAME("a", "s")} as author,
    f."createdAt", null::timestamptz as "deletedAt"
  from "PaymentFollowUp" f left join "User" a on a.id = f."createdById" left join "StudentProfile" s on s."userId" = a.id
  union all
  select x->>'id', b.id, x->>'kind', x->>'note', (x->>'promisedAt')::timestamptz::date, ${NAME("a", "s")},
    (x->>'createdAt')::timestamptz, b.at
  from ${trashed("followUps", "x")} left join "User" a on a.id = x->>'createdById'
    left join "StudentProfile" s on s."userId" = a.id`;

const ATTEMPTS = Prisma.sql`
  select a.id, a."userId" as "studentId", 'TOPIC' as kind, t.title, a.correct, null::float as score, a."startedAt",
    a."submittedAt" from "TopicAttempt" a join "Topic" t on t.id = a."topicId"
  union all
  select a.id, a."userId", 'WEEKLY', t.title, a.correct, a.score, a."startedAt", a."submittedAt"
    from "WeeklyAttempt" a join "WeeklyTest" t on t.id = a."weeklyTestId"
  union all
  select a.id, a."userId", 'MOCK', t.title, null, coalesce(a.scaled, a.raw), a."startedAt", a."submittedAt"
    from "MockAttempt" a join "MockTest" t on t.id = a."mockTestId"
  union all
  select a.id, a."userId", 'QUICK', t.title, a.correct, a.score, a."startedAt", a."submittedAt"
    from "QuickAttempt" a join "QuickTest" t on t.id = a."testId"`;

const MESSAGES = Prisma.sql`
  select id, "userId", direction::text, bot, "authorId", ${safeText("text")} as text, delivered, "createdAt",
    null::timestamptz as "deletedAt" from "DirectMessage"
  union all
  select x->>'id', b.id, x->>'direction', coalesce((x->>'bot')::bool, false), x->>'authorId', ${safeText("x->>'text'")},
    coalesce((x->>'delivered')::bool, true), (x->>'createdAt')::timestamptz, b.at from ${trashed("messages", "x")}`;

const BROADCASTS = Prisma.sql`
  select b.id, ${safeText("b.text")} as text, b.audience, (
      select coalesce(json_agg(n.name order by n.name), '[]') from names n
      where n.gid = b."groupId" or n.gid = any(b."groupIds")) as groups,
    b.photo is not null as photo, b.recipients, b.sent, ${NAME("a", "s")} as author, b."recalledAt", b."createdAt"
  from "Broadcast" b left join "User" a on a.id = b."createdById" left join "StudentProfile" s on s."userId" = a.id`;

const DELIVERIES = Prisma.sql`
  select "broadcastId", "userId", "messageId" is not null as delivered from "BroadcastDelivery"`;

const AI_MESSAGES = Prisma.sql`
  select m.id, m."chatId", c."userId", m.role::text, ${safeText("m.text")} as text, p.id is not null as photo,
    m."createdAt", null::timestamptz as "deletedAt"
  from "TutorMessage" m join "TutorChat" c on c.id = m."chatId" left join "TutorPhoto" p on p."messageId" = m.id
  union all
  select m->>'id', c->>'id', b.id, m->>'role', ${safeText("m->>'text'")}, exists (
      select 1 from jsonb_array_elements(c->'photos') p where p->>'messageId' = m->>'id'),
    (m->>'createdAt')::timestamptz, b.at
  from ${trashed("TutorChat", "c")} cross join lateral jsonb_array_elements(c->'messages') m`;

const LESSONS = Prisma.sql`
  select coalesce(l.id, t.id, c.id) as id, c.title as course, t.title as topic, l.title, l.body, l."videoUrl", l."isFree",
    c."isPublished" and coalesce(l."isPublished", true) as "isPublished",
    coalesce(l."createdAt", t."createdAt", c."createdAt") as "createdAt"
  from "Course" c left join "Topic" t on t."courseId" = c.id left join "Lesson" l on l."topicId" = t.id
  order by c."order", t."order", l."order"`;

const PLANS = Prisma.sql`
  select id, name, "priceUzs", "durationDays", description, "isActive", "createdAt" from "Plan" order by "order"`;

const SALARIES = Prisma.sql`
  select p.id, coalesce(${NAME("u", "s")}, '') as staff, p.month, p."amountUzs" as amount, p.note, p."paidAt"
  from "StaffSalary" p join "User" u on u.id = p."staffId" left join "StudentProfile" s on s."userId" = u.id`;

export const EXTRA_SECTIONS: Record<string, Prisma.Sql> = {
  subscriptions: SUBSCRIPTIONS,
  followUps: FOLLOW_UPS,
  attempts: ATTEMPTS,
  messages: MESSAGES,
  broadcasts: BROADCASTS,
  deliveries: DELIVERIES,
  aiMessages: AI_MESSAGES,
  lessons: LESSONS,
  plans: PLANS,
  salaries: SALARIES,
};
