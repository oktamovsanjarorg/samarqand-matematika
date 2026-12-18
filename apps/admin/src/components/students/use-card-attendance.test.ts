import type { MyAttendance } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { changesByGroup, liveDraft } from "./use-card-attendance";

const row = (date: string, status: MyAttendance["status"], groupId?: string): MyAttendance => ({
  date,
  status,
  homework: null,
  note: null,
  groupId,
});
const server = [
  row("2026-12-18", "ABSENT", "g2"),
  row("2026-12-16", "PRESENT", "g2"),
  row("2026-12-02", "LATE", "g1"),
];

describe("karta davomati qoralamasi", () => {
  it("serverdagi holatga qaytgan yoki ro'yxatda yo'q sana o'zgarish hisoblanmaydi", () => {
    expect(liveDraft(server, { "2026-12-18": "ABSENT", "2026-12-16": "LATE", "2026-11-01": "LATE" })).toEqual(
      {
        "2026-12-16": "LATE",
      },
    );
  });

  it("o'zgarishlar belgi qo'yilgan guruh bo'yicha yuboriladi", () => {
    const by = changesByGroup("u1", server, { "2026-12-18": "PRESENT", "2026-12-02": "ABSENT" });
    expect([...by.keys()]).toEqual(["g2", "g1"]);
    expect(by.get("g2")).toEqual([{ userId: "u1", date: "2026-12-18", status: "PRESENT" }]);
    expect(by.get("g1")).toEqual([{ userId: "u1", date: "2026-12-02", status: "ABSENT" }]);
  });

  it("guruhi noma'lum belgi yuborilmaydi", () => {
    expect(changesByGroup("u1", [row("2026-12-18", "ABSENT")], { "2026-12-18": "PRESENT" }).size).toBe(0);
  });
});
