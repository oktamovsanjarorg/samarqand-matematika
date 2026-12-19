import type {
  BotMessageStatus,
  ParentApproveBody,
  ParentApproveResult,
  ParentLinkResult,
  ParentPreview,
  PendingStudentsResult,
  QuickAttachBody,
  QuickAttachResult,
  QuickTargetsBody,
  QuickTargetsResult,
  StaffInviteStatus,
  StudentMergeBody,
  StudentMergeResult,
  StudentPickBody,
  StudentPickResult,
} from "@samarqand/shared";
import { internalKey, type TelegramProfile } from "@samarqand/shared/server";

/** API'ning faqat bot chaqira oladigan endpoint'lari (x-internal-key: BOT_TOKEN'dan HMAC) */
export function createInternalApi(opts: { baseUrl: string; botToken: string; fetchFn?: typeof fetch }) {
  const base = opts.baseUrl.replace(/\/$/, "");
  const key = internalKey(opts.botToken);
  const doFetch = opts.fetchFn ?? fetch;

  async function post<T>(path: string, body: object, timeoutMs = 10_000): Promise<T> {
    const res = await doFetch(`${base}/internal/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-internal-key": key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`API ${res.status}`);
    return (await res.json()) as T;
  }

  return {
    /** T-298: /start bosgan foydalanuvchi bazaga yoziladi */
    userSeen: (from: TelegramProfile) =>
      post<{ role: string; panelUrl: string | null; member: boolean }>("user-seen", { from }),
    adminLoginLink: (p: TelegramProfile) => post<{ url: string | null }>("admin-login-link", p),
    userPhone: (body: { from: TelegramProfile; contact: { phone_number: string; user_id?: number } }) =>
      post<{ status: "saved" | "match" | "foreign" | "unknown" }>("user-phone", body),
    parentCode: (from: TelegramProfile) => post<{ code: string | null }>("parent-code", { from }),
    /** T-231: havola kimniki ("...ning ota-onasimisiz?") */
    parentPreview: (code: string, from: TelegramProfile) =>
      post<ParentPreview>("parent-preview", { code, from }),
    parentLink: (body: {
      code: string;
      from: TelegramProfile;
      contact: { phone_number: string; user_id?: number };
    }) => post<ParentLinkResult>("parent-link", body),
    /** T-155: yordamchi taklif havolasi */
    staffInvite: (from: TelegramProfile, code: string) =>
      post<{ status: StaffInviteStatus }>("staff-invite", { from, code }),
    /** T-196: "yangi o'quvchi" xabaridagi guruh tugmasi */
    studentPick: (body: StudentPickBody) => post<StudentPickResult>("student-pick", body),
    /** T-221: "yangi o'quvchi" xabaridagi "Birlashtirish" tugmasi (BR-S10) */
    studentMerge: (body: StudentMergeBody) => post<StudentMergeResult>("student-merge", body),
    /** T-305: ota-ona so'rovi xabaridagi "Tasdiqlash" tugmasi */
    parentApprove: (body: ParentApproveBody) => post<ParentApproveResult>("parent-approve", body),
    /** T-360: shaxsiy chatga yozilgan oddiy matn ustozga */
    message: (from: TelegramProfile, text: string) =>
      post<{ status: BotMessageStatus }>("message", { from, text }),
    /** T-197: /yangi: qabul kutayotganlar xodimga tugmalar bilan qayta yuboriladi */
    pendingStudents: (from: TelegramProfile) => post<PendingStudentsResult>("pending-students", { from }),
    /** T-342: xodim kalit yoki rasm yubordi: biriktirish mumkin bo'lgan tez testlar */
    quickTargets: (body: QuickTargetsBody) => post<QuickTargetsResult>("quick-targets", body),
    /** T-342: "Qaysi testga biriktiray?" tugmasi; API rasmlarni Telegram'dan yuklab oladi (10 tagacha), uzoqroq kutiladi */
    quickAttach: (body: QuickAttachBody) => post<QuickAttachResult>("quick-attach", body, 120_000),
  };
}

/** grammY ctx.from → API kutadigan profil (ortiqcha maydonlarsiz) */
export function profileOf(f: {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
}): TelegramProfile {
  return { id: f.id, first_name: f.first_name, last_name: f.last_name, username: f.username };
}
