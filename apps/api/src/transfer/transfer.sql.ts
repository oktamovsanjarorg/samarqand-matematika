import { Prisma } from "@samarqand/db";

/**
 * Bitta so'rov, bitta lahza: hamma bo'lim bir-biriga mos chiqadi. Ustoz tomonidagi scripts/skd/export.sql bilan bir xil
 * (T-408): ustunlar nomma-nom yozilgan, shuning uchun kirish kodi, token, chek va yozishmalar faylga tushmaydi.
 */
export const TRANSFER_SQL = Prisma.sql`
select json_build_object(
  'format', 'skd/1',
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
      'access', s."accessMode", 'groupId', s."groupId", 'joinedAt', s."groupJoinedAt",
      'discountPct', s."discountPct", 'discountUzs', s."discountUzs",
      'createdAt', s."createdAt") order by u.id), '[]')
    from "StudentProfile" s join "User" u on u.id = s."userId"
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
