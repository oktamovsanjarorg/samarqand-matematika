import { Prisma } from "@samarqand/db";

/**
 * Bitta so'rov, bitta lahza: hamma bo'lim bir-biriga mos chiqadi (T-408). Guruhdan chiqqan o'quvchida groupId bo'sh,
 * shuning uchun oxirgi guruhi davomat, jurnal va axlat qutisidan topiladi (past: eng oxirgi iz). Ustunlar nomma-nom yozilgan, shuning uchun kirish kodi, token, chek va yozishmalar faylga tushmaydi.
 */
export const TRANSFER_SQL = Prisma.sql`
with traces as (
  select "userId" as uid, "groupId" as gid, date + time '12:00' as at from "Attendance"
  union all
  select data->>'userId', "entityId", "createdAt" from "AuditLog" where action = 'group.remove'
  union all
  select jsonb_array_elements_text(data->'userIds'), "entityId", "createdAt" from "AuditLog"
    where action = 'group.add' and jsonb_typeof(data->'userIds') = 'array'
  union all
  select "entityId", data->>'groupId', "createdAt" from "AuditLog"
    where action in ('student.accept', 'student.update') and data->>'groupId' is not null
  union all
  select p."userId", t."entityId", t."deletedAt" from "TrashItem" t
    cross join lateral jsonb_array_elements(t.data->'members') m
    join "StudentProfile" p on p.id = m->>'id'
    where t.entity = 'Group'
), names as (
  select id as gid, name from "Group"
  union
  select "entityId", data->>'name' from "AuditLog" l
    where action = 'group.delete' and not exists (select 1 from "Group" g where g.id = l."entityId")
), past as (
  select distinct on (t.uid) t.uid, t.gid, n.name from traces t join names n on n.gid = t.gid
  where n.name <> '' order by t.uid, t.at desc
)
select json_build_object(
  'format', 'skd/2',
  'exportedAt', now(),
  'planPriceUzs', (select "priceUzs" from "Plan" where "isActive" order by "order", "createdAt" limit 1),
  'groups', (
    select coalesce(json_agg(json_build_object(
      'id', id, 'name', name, 'schedule', schedule, 'priceUzs', "priceUzs",
      'isActive', "isActive", 'createdAt', "createdAt") order by id), '[]')
    from "Group"),
  'students', (
    select coalesce(json_agg(json_build_object(
      'id', u.id, 'telegramId', u."telegramId"::text, 'firstName', u."firstName",
      'lastName', u."lastName", 'username', u.username, 'phone', u.phone,
      'isBlocked', u."isBlocked", 'fullName', s."fullName", 'accepted', s."acceptedAt" is not null,
      'access', s."accessMode", 'groupId', s."groupId", 'lastGroup', case when s."groupId" is null and past.gid is not null
        then json_build_object('id', past.gid, 'name', past.name) end, 'joinedAt', s."groupJoinedAt",
      'discountPct', s."discountPct", 'discountUzs', s."discountUzs",
      'createdAt', s."createdAt") order by u.id), '[]')
    from "StudentProfile" s join "User" u on u.id = s."userId" left join past on past.uid = u.id
    where u.role = 'STUDENT' or s."acceptedAt" is not null),
  'parents', (
    select coalesce(json_agg(json_build_object(
      'id', u.id, 'studentId', s."userId", 'telegramId', u."telegramId"::text,
      'firstName', u."firstName", 'lastName', u."lastName", 'username', u.username,
      'phone', coalesce(u.phone, l.phone)) order by l."createdAt", l.id), '[]')
    from "ParentLink" l
    join "User" u on u.id = l."parentId"
    join "StudentProfile" s on s.id = l."studentId"
    where l.status = 'APPROVED'),
  'payments', (
    select coalesce(json_agg(json_build_object(
      'id', p.id, 'studentId', p."userId", 'amount', p."amountUzs", 'method', p.method,
      'paidAt', p."createdAt", 'startsAt', b."startsAt", 'endsAt', b."endsAt") order by p.id), '[]')
    from "Payment" p left join "Subscription" b on b."paymentId" = p.id
    where p.status = 'APPROVED'),
  'attendance', (
    select coalesce(json_agg(json_build_object(
      'studentId', "userId", 'groupId', "groupId", 'date', date, 'status', status,
      'homework', homework, 'note', note) order by date, id), '[]')
    from "Attendance"),
  'results', (
    select coalesce(json_agg(json_build_object(
      'id', r.id, 'studentId', r."userId", 'title', t.title, 'date', t.date,
      'correct', r.correct, 'questions', t."questionCount") order by r.id), '[]')
    from "OfflineResult" r join "OfflineTest" t on t.id = r."offlineTestId"
    where r."userId" is not null and t."publishedAt" is not null)
) as file`;
