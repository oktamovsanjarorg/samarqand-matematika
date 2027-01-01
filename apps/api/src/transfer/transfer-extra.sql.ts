import { Prisma } from "@samarqand/db";
import { NAME, binned, groupNames, safeText, trashed, who } from "./transfer-history.sql";

/** T-410: qolgan bo'limlar: yozishma, e'lon, AI suhbat, obuna, qarz yozuvlari, onlayn test, dars, ish haqi */
const SUBSCRIPTIONS = Prisma.sql`
  select b.id, b."userId" as "studentId", b."paymentId", p.name as plan, b."startsAt", b."endsAt", b."createdAt",
    null::timestamptz as "deletedAt" from "Subscription" b left join "Plan" p on p.id = b."planId"
  union all
  select x->>'id', b.id, x->>'paymentId', p.name, (x->>'startsAt')::timestamptz, (x->>'endsAt')::timestamptz,
    (x->>'createdAt')::timestamptz, b.at
  from ${trashed("subscriptions", "x")} left join "Plan" p on p.id = x->>'planId'
  union all
  select x->>'id', x->>'userId', x->>'paymentId', p.name, (x->>'startsAt')::timestamptz, (x->>'endsAt')::timestamptz,
    (x->>'createdAt')::timestamptz, t."deletedAt"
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

const MESSAGES = Prisma.sql`
  select id, "userId", direction::text, bot, "authorId", ${safeText("text")} as text, delivered, "handledAt", "createdAt",
    null::timestamptz as "deletedAt" from "DirectMessage"
  union all
  select x->>'id', b.id, x->>'direction', coalesce((x->>'bot')::bool, false), x->>'authorId', ${safeText("x->>'text'")},
    coalesce((x->>'delivered')::bool, true), (x->>'handledAt')::timestamptz, (x->>'createdAt')::timestamptz, b.at from ${trashed("messages", "x")}`;

const BROADCASTS = Prisma.sql`
  select b.id, ${safeText("b.text")} as text, b.audience, ${groupNames('b."groupId"', 'to_jsonb(b."groupIds")')} as groups,
    to_jsonb(b."groupIds") as "groupIds", b.photo is not null as photo, b.recipients, b.sent,
    ${who('b."createdById"')} as author, b."recalledAt", b."createdAt"
  from "Broadcast" b`;

const PLANNED = Prisma.sql`
  select x->>'id' as id, ${safeText("x->>'text'")} as text, x->>'audience' as audience,
    ${groupNames("x->>'groupId'", "x->'groupIds'")} as groups, coalesce(x->'groupIds', '[]') as "groupIds",
    x->>'photo' is not null as photo, (x->>'appButton')::bool as "appButton", (x->>'sendAt')::timestamptz as "sendAt",
    ${who("x->>'createdById'")} as author, (x->>'createdAt')::timestamptz as "createdAt", at as "deletedAt"
  from (
    select to_jsonb(p) as x, null::timestamptz as at from "BroadcastPlan" p
    union all select z.x, z.at from ${binned("BroadcastPlan", "t.data->'plan'", "z")}) y`;

const DELIVERIES = Prisma.sql`
  select "broadcastId", "userId", "messageId" is not null as delivered from "BroadcastDelivery"
  union all
  select x->>'broadcastId', b.id, x->>'messageId' is not null from ${trashed("broadcastsGot", "x")}`;

const AI_MESSAGES = Prisma.sql`
  select m.id, m."chatId", c."userId", m.role::text, ${safeText("m.text")} as text, p.id is not null as photo,
    c.mode::text, c."questionId", c."attemptId", c."createdAt" as "chatCreatedAt", m."createdAt", null::timestamptz as "deletedAt"
  from "TutorMessage" m join "TutorChat" c on c.id = m."chatId" left join "TutorPhoto" p on p."messageId" = m.id
  union all
  select m->>'id', c->>'id', b.id, m->>'role', ${safeText("m->>'text'")}, exists (
      select 1 from jsonb_array_elements(c->'photos') p where p->>'messageId' = m->>'id'),
    c->>'mode', c->>'questionId', c->>'attemptId', (c->>'createdAt')::timestamptz, (m->>'createdAt')::timestamptz, b.at
  from ${trashed("TutorChat", "c")} cross join lateral jsonb_array_elements(c->'messages') m`;

const LESSONS = Prisma.sql`
  select coalesce(l.id, t.id, c.id) as id, c.id as "courseId", t.id as "topicId", c.title as course,
    c.description as "courseText", t.title as topic, l.title, l.body, l."videoUrl", l."isFree",
    c."isPublished" and coalesce(l."isPublished", true) as "isPublished", l."announcedAt",
    c."createdAt" as "courseCreatedAt", t."createdAt" as "topicCreatedAt",
    coalesce(l."createdAt", t."createdAt", c."createdAt") as "createdAt", coalesce(l.at, t.at, c.at) as "deletedAt"
  from courses c left join topics t on t."courseId" = c.id left join lessons l on l."topicId" = t.id
  order by c."order", t."order", l."order"`;

const PLANS = Prisma.sql`
  select id, name, "priceUzs", "durationDays", description, "isActive", "createdAt" from "Plan" order by "order"`;

const SALARIES = Prisma.sql`
  select x->>'id' as id, x->>'staffId' as "staffId", coalesce(${who("x->>'staffId'")}, '') as staff, x->>'month' as month,
    (x->>'amountUzs')::int as amount, x->>'note' as note, (x->>'paidAt')::timestamptz as "paidAt",
    ${who("x->>'paidById'")} as "paidBy", at as "deletedAt"
  from (
    select to_jsonb(p) as x, null::timestamptz as at from "StaffSalary" p
    union all select x, b.at from ${trashed("salaries", "x")}
    union all select z.x, z.at from ${binned("Salary", "t.data->'salary'", "z")}) y`;

/** Nomma-nom: karta raqami, taklif kodi va texnik belgilar faylga tushmaydi */
const SETTINGS = Prisma.sql`
  select key, value from "AppSetting" where key in ('offline.sections', 'billing.options')`;

export const EXTRA_SECTIONS: Record<string, Prisma.Sql> = {
  subscriptions: SUBSCRIPTIONS,
  followUps: FOLLOW_UPS,
  messages: MESSAGES,
  broadcasts: BROADCASTS,
  plannedBroadcasts: PLANNED,
  deliveries: DELIVERIES,
  aiMessages: AI_MESSAGES,
  lessons: LESSONS,
  plans: PLANS,
  salaries: SALARIES,
  settings: SETTINGS,
};
