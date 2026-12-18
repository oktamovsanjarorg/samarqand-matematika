import { randomBytes } from "node:crypto";
import type { AttachPayload } from "./quick-attach-text";

export interface AttachEntry {
  userId: number;
  payload: AttachPayload;
  testIds: string[];
  at: number;
}

/**
 * T-342: "Qaysi testga biriktiray?" xabarining ma'lumoti (kalit matni yoki rasm file_id'lari).
 * callback_data 64 baytga sig'maydi, shuning uchun xotirada qisqa kalit bilan. Bot bitta nusxada ishlaydi;
 * qayta ishga tushsa, xodim qayta yuboradi
 */
export function createAttachStore(ttlMs = 30 * 60 * 1000, max = 200, now = () => Date.now()) {
  const items = new Map<string, AttachEntry>();
  return {
    put(e: Omit<AttachEntry, "at">): string {
      const token = randomBytes(6).toString("base64url");
      items.set(token, { ...e, at: now() });
      // Eng eskisi chiqariladi (Map qo'shilish tartibini saqlaydi)
      while (items.size > max) items.delete(items.keys().next().value as string);
      return token;
    },
    /** Faqat egasiga va muddati o'tmagan bo'lsa */
    get(token: string, userId: number): AttachEntry | null {
      const e = items.get(token);
      if (!e || now() - e.at > ttlMs) {
        items.delete(token);
        return null;
      }
      return e.userId === userId ? e : null;
    },
    drop(token: string) {
      items.delete(token);
    },
    /** Saqlanmagan bo'lsa (xato kalit, tarmoq): shu tugmalar yana ishlaydi */
    restore(token: string, e: AttachEntry) {
      items.set(token, e);
    },
  };
}
