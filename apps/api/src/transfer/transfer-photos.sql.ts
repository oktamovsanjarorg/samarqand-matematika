import { Prisma } from "@samarqand/db";
import { binned, trashed } from "./transfer-history.sql";

const list = (json: string, as: string) => Prisma.raw(`jsonb_array_elements(coalesce(${json}, '[]')) ${as}`);

/**
 * T-418 (BR-E02): hamma rasm: qaysi yozuvniki, nechanchisi va diskdagi joyi (path: faylga chiqmaydi, sxemada yo'q).
 * Rasmi bor har jadval va uning axlat qutisidagi nusxasi. key: rasmning o'z belgisi, tartib va nom shundan
 */
export const PHOTOS = Prisma.sql`
  select kind, id, n, "chatId", "questionId", path, "createdAt", "deletedAt",
    kind || '/' || concat_ws('-', coalesce(id, key), "questionId", case when n > 1 then n end)
      || '.' || lower(substring(path from '[^.]+$')) as file
  from (
    select *, row_number() over (partition by kind, id, "questionId", case when id is null then key end
      order by page, "createdAt", key)::int as n
    from (
      select distinct on (kind, id, "questionId", path) * from (
        select 'ai' as kind, p."messageId" as id, p.id as key, 0 as page, p."chatId", null as "questionId", p.path,
          p."createdAt", null::timestamptz as "deletedAt" from "TutorPhoto" p
        union all
        select 'ai', p->>'messageId', p->>'id', 0, c->>'id', null, p->>'path', (p->>'createdAt')::timestamptz, b.at
          from ${trashed("TutorChat", "c")}, ${list("c->'photos'", "p")}
        union all
        select 'elon', id, id, 0, null, null, 'broadcast/' || photo, "createdAt", null from "Broadcast"
        union all
        select 'reja', id, id, 0, null, null, 'broadcast/' || photo, "createdAt", null from "BroadcastPlan"
        union all
        select 'reja', z.id, z.id, 0, null, null, 'broadcast/' || (z.x->>'photo'), (z.x->>'createdAt')::timestamptz, z.at
          from ${binned("BroadcastPlan", "t.data->'plan'", "z")}
        union all
        select 'chek', id, id, 0, null, null, "receiptPath", "createdAt", null from "Payment"
        union all
        select 'chek', p->>'id', p->>'id', 0, null, null, p->>'receiptPath', (p->>'createdAt')::timestamptz, b.at
          from ${trashed("payments", "p")}
        union all
        select 'chek', z.id, z.id, 0, null, null, z.x->>'receiptPath', (z.x->>'createdAt')::timestamptz, z.at
          from ${binned("Payment", "t.data->'payment'", "z")}
        union all
        select 'yechim', p."attemptId", p.id, 0, null, p."questionId", p.path, p."createdAt", null from "SolutionPhoto" p
        union all
        select 'yechim', p->>'attemptId', p->>'id', 0, null, p->>'questionId', p->>'path',
          (p->>'createdAt')::timestamptz, b.at
          from ${trashed("weeklyAttempts", "a")}, ${list("a->'answers'", "r")}, ${list("r->'photos'", "p")}
        union all
        select 'yechim', z.x->>'attemptId', z.id, 0, null, z.x->>'questionId', z.x->>'path',
          (z.x->>'createdAt')::timestamptz, z.at from ${binned("SolutionPhoto", "t.data->'photo'", "z")}
        union all
        select 'qoralama', p."attemptId", p.id, 0, null, null, p.path, p."createdAt", null from "QuickDraftPhoto" p
        union all
        select 'qoralama', p->>'attemptId', p->>'id', 0, null, null, p->>'path', (p->>'createdAt')::timestamptz, b.at
          from ${trashed("quickAttempts", "a")}, ${list("a->'draftPhotos'", "p")}
        union all
        select 'qoralama', p->>'attemptId', p->>'id', 0, null, null, p->>'path', (p->>'createdAt')::timestamptz, z.at
          from ${binned("QuickTest", "t.data->'attempts'", "z")}, ${list("z.x", "a")}, ${list("a->'draftPhotos'", "p")}
        union all
        select 'qoralama', z.x->>'attemptId', z.id, 0, null, null, z.x->>'path', (z.x->>'createdAt')::timestamptz, z.at
          from ${binned("DraftPhoto", "t.data->'photo'", "z")}
        union all
        select 'sahifa', q.id, p.path, p.page::int, null, null, p.path, q."createdAt", null
          from "QuickTest" q, unnest(q.pages) with ordinality p(path, page)
        union all
        select 'sahifa', z.id, p.path, p.page::int, null, null, p.path, (z.x->>'createdAt')::timestamptz, z.at
          from ${binned("QuickTest", "t.data->'test'", "z")},
            jsonb_array_elements_text(z.x->'pages') with ordinality p(path, page)
        union all
        select 'sahifa', z.x->>'testId', z.x->>'path', 1000, null, null, z.x->>'path', z.at, z.at
          from ${binned("QuickPage", "t.data", "z")}
      ) every where path is not null
      order by kind, id, "questionId", path, "deletedAt" desc nulls first
    ) once
  ) numbered
  order by "createdAt", kind, path`;
