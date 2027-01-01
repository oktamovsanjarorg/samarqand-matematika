import { Prisma } from "@samarqand/db";

/** Ism: profilidagi to'liq ism, bo'lmasa Telegram ismi (common/person.ts bilan bir xil) */
export const NAME = (user: string, profile: string) =>
  Prisma.raw(
    `coalesce(${profile}."fullName", nullif(concat_ws(' ', ${user}."firstName", ${user}."lastName"), ''))`,
  );

export const person = (u: string) =>
  Prisma.raw(
    `${u}.id, ${u}."telegramId"::text as "telegramId", ${u}."firstName", ${u}."lastName", ${u}.username, ${u}.phone`,
  );

/** Hisobning o'zi: roli, huquqi, oyligi, bloklangani (T-417) */
export const account = (u: string) =>
  Prisma.raw(
    `${u}.role::text, to_jsonb(${u}.permissions) as permissions, ${u}."salaryUzs", ${u}."isBlocked", ${u}."blockedReason",
      ${u}."lastSeenAt", ${u}."createdAt" as "registeredAt"`,
  );

/** Shu odamning axlat qutisidagi nusxadan (`d`) olingan ustunlari: account() bilan bir xil tartibda */
export const accountOf = (d: string) =>
  Prisma.raw(
    `${d}->>'role', coalesce(${d}->'permissions', '[]'), (${d}->>'salaryUzs')::int, (${d}->>'isBlocked')::bool,
      ${d}->>'blockedReason', (${d}->>'lastSeenAt')::timestamptz, (${d}->>'createdAt')::timestamptz`,
  );

/** Xodim ismi id bo'yicha: kim belgilagan, tasdiqlagan, yozgan; hisobi o'chgan bo'lsa nusxasidan */
export const who = (id: string) =>
  Prisma.raw(`coalesce((select coalesce(ws."fullName", nullif(concat_ws(' ', w."firstName", w."lastName"), ''))
    from "User" w left join "StudentProfile" ws on ws."userId" = w.id where w.id = ${id}),
    (select coalesce(wb.s->>'fullName', nullif(concat_ws(' ', wb.d->>'firstName', wb.d->>'lastName'), ''))
      from bin wb where wb.id = ${id} limit 1))`);

/** Guruh nomlari: asosiy guruh id si va hamma guruh id lari (jsonb ro'yxat) bo'yicha */
export const groupNames = (id: string, ids: string) =>
  Prisma.raw(`(select coalesce(json_agg(n.name order by n.name), '[]') from names n
    where n.gid = ${id} or coalesce(${ids}, '[]') @> to_jsonb(n.gid))`);

/** Axlat qutisidagi shu turdagi yozuvlar: `as`.x nusxaning `part` qismi, `as`.at o'chirilgan vaqti */
export const binned = (entity: string, part: string, as: string) =>
  Prisma.raw(`(select t."entityId" as id, ${part} as x, t."deletedAt" as at from "TrashItem" t
    where t.entity = '${entity}') ${as}`);

/** O'chirilgan o'quvchilar nusxasidagi ro'yxat: har elementi `as` nomi bilan, egasi `b` (bin) */
export const trashed = (list: string, as: string) =>
  Prisma.raw(`bin b cross join lateral jsonb_array_elements(coalesce(b.d->'${list}', '[]')) ${as}`);

/** Matndagi havolada kirish kodi bo'lishi mumkin (t.me/bot?start=...): kod yulduzcha bo'ladi */
export const safeText = (column: string) =>
  Prisma.raw(`regexp_replace(${column}, '((start|startapp|token|code)=)[A-Za-z0-9_-]+', '\\1***', 'gi')`);

/**
 * O'chirilgan guruhlar: T-261 dan keyingisi to'liq nusxasi bilan axlat qutisida, oldingisining faqat nomi va kunlari
 * jurnalda qolgan
 */
export const DELETED_GROUPS = Prisma.sql`
  select g.gid, g.name, t.g->>'schedule', (t.g->>'priceUzs')::int, false, t.g->>'billingMode',
    (t.g->>'billingDay')::int, (t.g->>'termEndsAt')::timestamptz::date,
    coalesce((t.g->>'createdAt')::timestamptz, (select min("createdAt") from "AuditLog" c
      where c.action = 'group.create' and c."entityId" = g.gid), g.at), g.at
  from names g left join lateral (select data->'group' as g from "TrashItem"
    where entity = 'Group' and "entityId" = g.gid order by "deletedAt" desc limit 1) t on true
  where g.at is not null`;

/**
 * bin: o'chirilgan o'quvchi (d hamma nusxa, s profili). owners: uning test natijalari (o'chganda natija egasiz qoladi). names: guruh nomlari, o'chirilganlari ham.
 * past: guruhi yo'q odamning oxirgi guruhi, davomat, jurnal va axlat qutisidagi eng oxirgi iz bo'yicha.
 * imported: Excel importi har o'quvchini guruh bilan yaratgan, guruhdan chiqarish va o'zgartirish esa jurnalga tushadi.
 * Shuning uchun izsiz guruhsiz qolgan odam o'sha importda to'lgan va nusxasiz o'chirilgan guruhlardan birida bo'lgan:
 * bitta bo'lsa nomi, bir nechta bo'lsa "A yoki B" yoziladi, taxmin qilinmaydi.
 */
export const HISTORY = Prisma.sql`
bin as (
  select "entityId" as id, data as d, case when jsonb_typeof(data->'student') = 'object' then data->'student' end as s,
    "deletedAt" as at from "TrashItem" where entity = 'Student'
), owners as (
  select distinct on (r->>'id') r->>'id' as rid, b.id as uid from bin b
    cross join lateral jsonb_array_elements(b.d->'offlineResults') r order by r->>'id', b.at desc
), traces as (
  select "userId" as uid, "groupId" as gid, date + time '12:00' as at from "Attendance"
  union all
  select data->>'userId', "entityId", "createdAt" from "AuditLog" where action = 'group.remove'
  union all
  select jsonb_array_elements_text(data->'userIds'), "entityId", "createdAt" from "AuditLog"
    where action = 'group.add' and jsonb_typeof(data->'userIds') = 'array'
  union all
  select "entityId", data->>'groupId', "createdAt" from "AuditLog"
    where action in ('student.accept', 'student.update', 'student.create') and "entityId" is not null
      and data->>'groupId' is not null
  union all
  select p."userId", t."entityId", t."deletedAt" from "TrashItem" t
    cross join lateral jsonb_array_elements(t.data->'members') m
    join "StudentProfile" p on p.id = m->>'id'
    where t.entity = 'Group'
  union all
  select id, s->>'groupId', at from bin where s->>'groupId' is not null
  union all
  select b.id, a->>'groupId', (a->>'date')::timestamptz from bin b
    cross join lateral jsonb_array_elements(b.d->'attendance') a
), names as (
  select id as gid, name, null::timestamptz as at from "Group"
  union all
  select * from (
    select distinct on ("entityId") "entityId", data->>'name', "createdAt" from "AuditLog" l
    where action = 'group.delete' and data->>'name' <> '' and not exists (
      select 1 from "Group" g where g.id = l."entityId")
    order by "entityId", "createdAt" desc) d
), imports as (
  select l."createdAt" as at, l.data->>'groupId' as gid, n.name from "AuditLog" l join names n on n.gid = l.data->>'groupId'
  where l.action = 'student.create' and l.data->>'source' = 'excel' and n.at is not null and not exists (
    select 1 from "TrashItem" t where t.entity = 'Group' and t."entityId" = n.gid)
), imported as (
  select u.id as uid, string_agg(distinct i.gid, '|') as gid, string_agg(distinct i.name, ' yoki ') as name
  from "User" u join imports i on u."createdAt" between i.at - interval '10 seconds' and i.at
  group by u.id
), latest as (
  select distinct on (t.uid) t.uid, t.gid, n.name from traces t join names n on n.gid = t.gid
  order by t.uid, t.at desc
), past as (
  select coalesce(l.uid, i.uid) as uid,
    json_build_object('id', coalesce(l.gid, i.gid), 'name', coalesce(l.name, i.name)) as last
  from latest l full join imported i on i.uid = l.uid
)`;
