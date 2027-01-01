import { Prisma } from "@samarqand/db";
import {
  DELETED_GROUPS,
  HISTORY,
  NAME,
  account,
  accountOf,
  binned,
  person,
  trashed,
  who,
} from "./transfer-history.sql";
import { EXTRA_SECTIONS } from "./transfer-extra.sql";
import { PHOTOS } from "./transfer-photos.sql";
import { TEST_CTES, TEST_SECTIONS } from "./transfer-tests.sql";

/** Odam, guruh va guruhga oid bo'limlar. Ustunlar nomma-nom yozilgan: kirish kodi va token faylga tushmaydi */
const GROUPS = Prisma.sql`
  select id, name, schedule, "priceUzs", "isActive", "billingMode"::text, "billingDay", "termEndsAt", "createdAt",
    null::timestamptz as "deletedAt" from "Group"
  union all ${DELETED_GROUPS}`;

const STUDENTS = Prisma.sql`
  select ${person("u")}, ${account("u")}, s."fullName", s."acceptedAt" is not null as accepted,
    s."acceptedAt", ${who('s."acceptedById"')} as "acceptedBy",
    s."accessMode"::text as access, s."groupId", case when s."groupId" is null then past.last end as "lastGroup",
    s."groupJoinedAt" as "joinedAt", s."discountPct", s."discountUzs", to_jsonb(s."parentPhones") as "parentPhones",
    s."createdAt", null::timestamptz as "deletedAt"
  from "StudentProfile" s join "User" u on u.id = s."userId" left join past on past.uid = u.id
  where u.role = 'STUDENT' or s."acceptedAt" is not null
  union all
  select b.id, b.d->>'telegramId', b.d->>'firstName', b.d->>'lastName', b.d->>'username', b.d->>'phone',
    ${accountOf("b.d")}, b.s->>'fullName', b.s->>'acceptedAt' is not null,
    (b.s->>'acceptedAt')::timestamptz, ${who("b.s->>'acceptedById'")},
    coalesce(b.s->>'accessMode', 'AUTO'), null, past.last,
    (b.s->>'groupJoinedAt')::timestamptz, (b.s->>'discountPct')::int, (b.s->>'discountUzs')::int,
    coalesce(b.s->'parentPhones', '[]'), coalesce(b.s->>'createdAt', b.d->>'createdAt')::timestamptz, b.at
  from bin b left join past on past.uid = b.id`;

/** Ulanish to'rt joyda: bazada, alohida o'chirilgan, o'quvchi bilan va ota-onaning o'zi bilan birga o'chirilgan */
const PARENTS = Prisma.sql`
  select u.id, u."telegramId"::text as "telegramId", u."firstName", u."lastName", u.username,
    coalesce(u.phone, l.phone) as phone, ${account("u")}, s."userId" as "studentId", l.status::text,
    l.phone as "linkPhone", coalesce(to_jsonb(l.flags), '[]') as flags, ${who('l."reviewedById"')} as "reviewedBy", l."reviewedAt",
    l."rejectReason", l."createdAt", null::timestamptz as "deletedAt"
  from "ParentLink" l join "User" u on u.id = l."parentId" join "StudentProfile" s on s.id = l."studentId"
  union all
  select x.l->>'parentId', u."telegramId"::text, coalesce(u."firstName", b.d->>'firstName', ''),
    coalesce(u."lastName", b.d->>'lastName'), coalesce(u.username, b.d->>'username'),
    coalesce(u.phone, b.d->>'phone', x.l->>'phone'), coalesce(u.role::text, b.d->>'role', 'PARENT'),
    coalesce(to_jsonb(u.permissions), b.d->'permissions', '[]'), coalesce(u."salaryUzs", (b.d->>'salaryUzs')::int),
    coalesce(u."isBlocked", (b.d->>'isBlocked')::bool, false), coalesce(u."blockedReason", b.d->>'blockedReason'),
    coalesce(u."lastSeenAt", (b.d->>'lastSeenAt')::timestamptz),
    coalesce(u."createdAt", (b.d->>'createdAt')::timestamptz, (x.l->>'createdAt')::timestamptz), x.sid, x.l->>'status', x.l->>'phone',
    coalesce(x.l->'flags', '[]'), ${who("x.l->>'reviewedById'")}, (x.l->>'reviewedAt')::timestamptz,
    x.l->>'rejectReason', (x.l->>'createdAt')::timestamptz, x.at
  from (
    select t.data as l, t."deletedAt" as at,
      coalesce(p."userId", (select b.id from bin b where b.s->>'id' = t.data->>'studentId' limit 1)) as sid
    from "TrashItem" t left join "StudentProfile" p on p.id = t.data->>'studentId' where t.entity = 'ParentLink'
    union all
    select l, b.at, b.id from bin b cross join lateral jsonb_array_elements(b.s->'parents') l
    union all
    select l, b.at, p."userId" from ${trashed("children", "l")} join "StudentProfile" p on p.id = l->>'studentId'
  ) x left join "User" u on u.id = x.l->>'parentId' left join bin b on b.id = x.l->>'parentId'
  where x.sid is not null`;

const OTHERS = Prisma.sql`
  select ${person("u")}, ${account("u")}, u."createdAt" from "User" u
  left join "StudentProfile" s on s."userId" = u.id
  where not (s.id is not null and (u.role = 'STUDENT' or s."acceptedAt" is not null))
    and not exists (select 1 from "ParentLink" l where l."parentId" = u.id)`;

const PAYMENTS = Prisma.sql`
  select p.id, p."userId" as "studentId", p."amountUzs" as amount, p.method::text, p.status::text,
    nullif(concat_ws('; ', p."payerNote", p."reviewNote"), '') as note, l.name as plan,
    p."receiptPath" is not null as receipt, ${who('p."submittedById"')} as "submittedBy",
    ${who('p."reviewedById"')} as "reviewedBy", p."reviewedAt", p."createdAt" as "paidAt", b."startsAt", b."endsAt",
    null::timestamptz as "deletedAt"
  from "Payment" p left join "Plan" l on l.id = p."planId" left join "Subscription" b on b."paymentId" = p.id
  union all
  select p->>'id', y.uid, (p->>'amountUzs')::int, p->>'method', p->>'status',
    nullif(concat_ws('; ', p->>'payerNote', p->>'reviewNote'), ''), l.name, p->>'receiptPath' is not null,
    ${who("p->>'submittedById'")}, ${who("p->>'reviewedById'")}, (p->>'reviewedAt')::timestamptz,
    (p->>'createdAt')::timestamptz, (y.sub->>'startsAt')::timestamptz, (y.sub->>'endsAt')::timestamptz, y.at
  from (
    select p, b.id as uid, b.at, (select x from jsonb_array_elements(b.d->'subscriptions') x
      where x->>'paymentId' = p->>'id' limit 1) as sub from ${trashed("payments", "p")}
    union all
    select z.x, z.x->>'userId', z.at, null from ${binned("Payment", "t.data->'payment'", "z")}
  ) y left join "Plan" l on l.id = y.p->>'planId'`;

const ATTENDANCE = Prisma.sql`
  select a."userId" as "studentId", a."groupId", a.date, a.status::text, a.homework::text, a.note,
    ${NAME("m", "ms")} as "markedBy", null::timestamptz as "deletedAt"
  from "Attendance" a left join "User" m on m.id = a."markedById" left join "StudentProfile" ms on ms."userId" = m.id
  union all
  select a->>'userId', a->>'groupId', (a->>'date')::timestamptz::date, a->>'status', a->>'homework', a->>'note',
    ${NAME("m", "ms")}, x.at
  from (
    select a, b.at from ${trashed("attendance", "a")}
    union all
    select a, t."deletedAt" from "TrashItem" t cross join lateral jsonb_array_elements(t.data->'attendance') a
      where t.entity = 'Group'
    union all
    select a, t."deletedAt" from "TrashItem" t cross join lateral jsonb_array_elements(t.data->'rows') a
      where t.entity = 'Attendance'
  ) x left join "User" m on m.id = a->>'markedById' left join "StudentProfile" ms on ms."userId" = m.id`;

/** O'quvchi o'chganda natija egasiz qoladi: egasi axlat qutisidagi nusxadan topiladi */
const RESULTS = Prisma.sql`
  select r.id, t.id as "testId", coalesce(r."userId", o.uid) as "studentId", r.name, r.line,
    r.phone, t.title, t.date,
    t."publishedAt" is not null as published, r.correct, r.wrong, r.blank, r.percent, t."questionCount" as questions,
    r.score, r.grade, r.answers, null::timestamptz as "deletedAt"
  from "OfflineResult" r join "OfflineTest" t on t.id = r."offlineTestId" left join owners o on o.rid = r.id
  union all
  select r->>'id', t."entityId", coalesce(r->>'userId', o.uid), r->>'name', (r->>'line')::int, r->>'phone',
    t.data->'test'->>'title',
    (t.data->'test'->>'date')::timestamptz::date, t.data->'test'->>'publishedAt' is not null, (r->>'correct')::int,
    (r->>'wrong')::int, (r->>'blank')::int, (r->>'percent')::float, (t.data->'test'->>'questionCount')::int, (r->>'score')::float,
    r->>'grade', r->>'answers', t."deletedAt"
  from "TrashItem" t cross join lateral jsonb_array_elements(t.data->'results') r
    left join owners o on o.rid = r->>'id' where t.entity = 'OfflineTest'`;

const SECTIONS: Record<string, Prisma.Sql> = {
  groups: GROUPS,
  students: STUDENTS,
  parents: PARENTS,
  others: OTHERS,
  payments: PAYMENTS,
  attendance: ATTENDANCE,
  results: RESULTS,
  ...EXTRA_SECTIONS,
  ...TEST_SECTIONS,
  photos: PHOTOS,
};

/** Bitta so'rov, bitta lahza: hamma bo'lim bir-biriga mos chiqadi (T-408). O'chirilganlar ham kiradi (T-410) */
export const TRANSFER_SQL = Prisma.sql`
with ${HISTORY}, ${TEST_CTES}
select json_build_object(
  'format', 'skd/2',
  'exportedAt', now(),
  'planPriceUzs', (select "priceUzs" from "Plan" where "isActive" order by "order", "createdAt" limit 1),
  ${Prisma.join(
    Object.entries(SECTIONS).map(
      ([key, sql]) =>
        Prisma.sql`${Prisma.raw(`'${key}'`)}, (select coalesce(json_agg(row_to_json(q)), '[]') from (${sql}) q)`,
    ),
    ",\n",
  )}
) as file`;
