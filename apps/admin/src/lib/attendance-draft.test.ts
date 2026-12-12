import type { AttendanceSheet } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { draftChanges, initialDraft } from "./attendance-draft";

const sheet: AttendanceSheet = {
  date: "2026-12-03",
  rows: [
    {
      userId: "a",
      name: "A",
      left: false,
      later: false,
      updatedAt: "2026-12-03T05:00:00.000Z",
      status: "PRESENT",
      homework: "DONE",
      note: null,
    },
    {
      userId: "b",
      name: "B",
      left: false,
      later: false,
      updatedAt: "2026-12-03T05:01:00.000Z",
      status: "ABSENT",
      homework: null,
      note: "Kasal",
    },
    {
      userId: "c",
      name: "C",
      left: false,
      later: false,
      updatedAt: null,
      status: null,
      homework: null,
      note: null,
    },
  ],
};

describe("davomat qoralamasi (T-243, BR-G02)", () => {
  it("o'zgarmagan qoralama: o'zgarish yo'q", () => {
    expect(draftChanges(sheet, initialDraft(sheet))).toEqual({ marks: [], removed: [] });
  });

  it("yangi, o'zgargan va olib tashlangan belgilar ajratiladi; bo'sh izoh null", () => {
    const d = initialDraft(sheet);
    delete d.b;
    d.a = { status: "ABSENT", homework: "DONE", note: " " };
    d.c = { status: "LATE", homework: null, note: "" };
    expect(draftChanges(sheet, d)).toEqual({
      marks: [
        { userId: "a", status: "ABSENT", homework: null, note: null, since: "2026-12-03T05:00:00.000Z" },
        { userId: "c", status: "LATE", homework: null, note: null, since: null },
      ],
      removed: ["b"],
    });
  });

  it("T-377: varaqda endi yo'q o'quvchining qoralamadagi belgisi yuborilmaydi", () => {
    const d = { ...initialDraft(sheet), gone: { status: "PRESENT" as const, homework: null, note: "" } };
    expect(draftChanges(sheet, d)).toEqual({ marks: [], removed: [] });
  });
});
