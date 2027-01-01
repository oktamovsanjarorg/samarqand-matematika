import { Prisma } from "@samarqand/db";
import { binned, groupNames, trashed, who } from "./transfer-history.sql";

/**
 * T-417 (BR-E01): darslar, testlar, savollar va urinishlar, o'chirilganlari bilan. Bazadagi qator ham, axlat qutisidagi
 * nusxa ham JSON (x) bo'lib bir xil o'qiladi. `data`: alohida ustun qilinmagan maydonlar; rasm yo'llari kirmaydi
 */
const DATA = (drop: string) => Prisma.raw(`(x - '{${drop}}'::text[])`);

/** Kurs, mavzu, dars (bazadagi va o'chirilgan); exams: urinish qaysi testniki; tries: hamma urinish */
export const TEST_CTES = Prisma.sql`
courses as (
  select c.*, null::timestamptz as at from "Course" c
  union all select r.*, z.at from ${binned("Course", "t.data", "z")}, jsonb_populate_record(null::"Course", z.x) r
), topics as (
  select t.*, null::timestamptz as at from "Topic" t
  union all select r.*, z.at from ${binned("Topic", "t.data", "z")}, jsonb_populate_record(null::"Topic", z.x) r
), lessons as (
  select l.*, null::timestamptz as at from "Lesson" l
  union all select r.*, z.at from ${binned("Lesson", "t.data", "z")}, jsonb_populate_record(null::"Lesson", z.x) r
), exams as (
  select 'WEEKLY' as kind, to_jsonb(w) || jsonb_build_object('questions', (select coalesce(jsonb_agg(
      to_jsonb(q) - 'weeklyTestId' order by q."order"), '[]') from "WeeklyQuestion" q where q."weeklyTestId" = w.id)) as x,
    null::timestamptz as at from "WeeklyTest" w
  union all
  select 'MOCK', to_jsonb(m) || jsonb_build_object('questions', (select coalesce(jsonb_agg(
      to_jsonb(q) - 'mockTestId' order by q."order"), '[]') from "MockQuestion" q where q."mockTestId" = m.id)),
    null from "MockTest" m
  union all select 'QUICK', to_jsonb(k), null from "QuickTest" k
  union all
  select case t.entity when 'WeeklyTest' then 'WEEKLY' when 'MockTest' then 'MOCK' else 'QUICK' end,
    t.data->'test' || jsonb_strip_nulls(jsonb_build_object('questions', t.data->'questions')), t."deletedAt"
  from "TrashItem" t where t.entity in ('WeeklyTest', 'MockTest', 'QuickTest')
), tries as (
  select 'TOPIC' as kind, "userId" as uid, to_jsonb(a) || jsonb_build_object('answers', (select
      jsonb_agg(to_jsonb(r)) from "TopicAnswer" r where r."attemptId" = a.id)) as x, null::timestamptz as at
    from "TopicAttempt" a
  union all
  select 'WEEKLY', "userId", to_jsonb(a) || jsonb_build_object('answers', (select jsonb_agg(to_jsonb(r) ||
      jsonb_build_object('aiReview', (select to_jsonb(v) from "AiReview" v where v."attemptId" = r."attemptId"
        and v."questionId" = r."questionId"))) from "WeeklyAnswer" r where r."attemptId" = a.id)), null
    from "WeeklyAttempt" a
  union all
  select 'MOCK', "userId", to_jsonb(a) || jsonb_build_object('answers', (select
      jsonb_agg(to_jsonb(r)) from "MockAnswer" r where r."attemptId" = a.id)), null from "MockAttempt" a
  union all
  select 'QUICK', "userId", to_jsonb(a) || jsonb_build_object('draftReview',
      (select to_jsonb(r) from "QuickDraftReview" r where r."attemptId" = a.id)), null from "QuickAttempt" a
  union all select 'TOPIC', b.id, x, b.at from ${trashed("topicAttempts", "x")}
  union all select 'WEEKLY', b.id, x, b.at from ${trashed("weeklyAttempts", "x")}
  union all select 'MOCK', b.id, x, b.at from ${trashed("mockAttempts", "x")}
  union all select 'QUICK', b.id, x, b.at from ${trashed("quickAttempts", "x")}
  union all
  select 'QUICK', a->>'userId', a, z.at from ${binned("QuickTest", "t.data->'attempts'", "z")},
    jsonb_array_elements(z.x) a
)`;

const TEST_ID = Prisma.raw(`coalesce(x->>'topicId', x->>'weeklyTestId', x->>'mockTestId', x->>'testId')`);

/** Tez test javoblari urinishning o'zida (data), qolganlariniki ANSWERS da */
const ATTEMPTS = Prisma.sql`
  select x->>'id' as id, uid as "studentId", a.kind, ${TEST_ID} as "testId", coalesce((select e.x->>'title' from exams e
      where e.x->>'id' = ${TEST_ID} limit 1), (select title from topics where id = ${TEST_ID} limit 1), '') as title,
    (x->>'correct')::int as correct, coalesce(x->>'score', x->>'scaled', x->>'raw')::float as score,
    (x->>'startedAt')::timestamptz as "startedAt", (x->>'submittedAt')::timestamptz as "submittedAt", at as "deletedAt",
    ${DATA("id,userId,topicId,weeklyTestId,mockTestId,testId,correct,startedAt,submittedAt,draftPhotos")}
      - case when a.kind = 'QUICK' then '' else 'answers' end as data
  from tries a`;

const ANSWERS = Prisma.sql`
  select try as "attemptId", x->>'questionId' as "questionId", (x->>'order')::int as "order", x->>'result' as result,
    (x->>'teacherPoints')::int as "teacherPoints", x->>'teacherNote' as "teacherNote",
    ${who("x->>'reviewedById'")} as "reviewedBy", (x->>'reviewedAt')::timestamptz as "reviewedAt", at as "deletedAt",
    ${DATA("attemptId,questionId,order,result,teacherPoints,teacherNote,reviewedById,reviewedAt,photos")} as data
  from (
    select a.x->>'id' as try, r as x, a.at from tries a cross join lateral jsonb_array_elements(
      case when jsonb_typeof(a.x->'answers') = 'array' then a.x->'answers' else '[]' end) r) y`;

const TESTS = Prisma.sql`
  select x->>'id' as id, kind, x->>'title' as title, ${groupNames("null", "x->'groupIds'")} as groups,
    (x->>'opensAt')::timestamptz as "opensAt", (x->>'closesAt')::timestamptz as "closesAt",
    coalesce((x->>'isPublished')::bool, x->>'publishedAt' is not null) as published, ${who("x->>'createdById'")} as author,
    (x->>'createdAt')::timestamptz as "createdAt", at as "deletedAt",
    ${DATA("id,title,opensAt,closesAt,isPublished,createdById,createdAt,pages")} as data
  from exams`;

const QUESTIONS = Prisma.sql`
  select x->>'id' as id, x->>'topicId' as "topicId", (select title from topics where id = x->>'topicId' limit 1) as topic,
    x->>'type' as type, x->>'text' as text, (x->>'difficulty')::int as difficulty,
    (x->>'isPublished')::bool as "isPublished", (x->>'createdAt')::timestamptz as "createdAt", at as "deletedAt",
    ${DATA("id,topicId,type,text,difficulty,isPublished,createdAt")} as data
  from (select to_jsonb(q) as x, null::timestamptz as at from "Question" q
    union all select z.x, z.at from ${binned("Question", "t.data", "z")}) y`;

const TEMPLATES = Prisma.sql`
  select id, name, "durationMin", "scaleMax", "isActive", "createdAt",
    jsonb_build_object('sections', sections, 'grades', grades) as data from "ExamTemplate"`;

const PAPERS = Prisma.sql`
  select x->>'id' as id, x->>'title' as title, (x->>'date')::timestamptz::date as date,
    ${groupNames("x->>'groupId'", "x->'groupIds'")} as groups, (x->>'questionCount')::int as questions,
    coalesce(x->>'scoring', 'RASCH') as scoring, (x->>'scaleMax')::float as "scaleMax",
    (x->>'publishedAt')::timestamptz as "publishedAt", ${who("x->>'createdById'")} as author,
    (x->>'createdAt')::timestamptz as "createdAt", at as "deletedAt",
    ${DATA("id,title,date,questionCount,scoring,scaleMax,publishedAt,createdById,createdAt")} as data
  from (select to_jsonb(t) as x, null::timestamptz as at from "OfflineTest" t
    union all select z.x, z.at from ${binned("OfflineTest", "t.data->'test'", "z")}) y`;

const ABSENCES = Prisma.sql`
  select x->>'id' as id, x->>'offlineTestId' as "testId", x->>'userId' as "studentId", p.title, p.date,
    x->>'note' as note, (x->>'parents')::int as parents, (x->>'notifiedAt')::timestamptz as "notifiedAt", y.at as "deletedAt"
  from (select to_jsonb(a) as x, null::timestamptz as at from "OfflineAbsence" a
    union all select x, b.at from ${trashed("offlineAbsences", "x")}
    union all select a, z.at from ${binned("OfflineTest", "t.data->'absences'", "z")}, jsonb_array_elements(z.x) a) y
  cross join lateral (select title, date from "OfflineTest" where id = y.x->>'offlineTestId'
    union all select z.x->>'title', (z.x->>'date')::timestamptz::date from ${binned("OfflineTest", "t.data->'test'", "z")}
      where z.id = y.x->>'offlineTestId' limit 1) p`;

export const TEST_SECTIONS: Record<string, Prisma.Sql> = {
  papers: PAPERS,
  absences: ABSENCES,
  attempts: ATTEMPTS,
  answers: ANSWERS,
  tests: TESTS,
  questions: QUESTIONS,
  examTemplates: TEMPLATES,
};
