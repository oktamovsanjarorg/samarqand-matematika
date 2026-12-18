import type { AdminOfflineTestRow, AdminQuickTestRow } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { inSection, offlineRow, quickRow } from "./test-rows";

const offline = {
  id: "o",
  title: "Nazorat",
  date: "2026-12-14",
  count: 24,
  matched: 22,
  avgScore: 18,
  scaleMax: 30,
  publishedAt: null,
} as AdminOfflineTestRow;
const quick = {
  id: "q",
  title: "Logarifm",
  window: "draft",
  keyMissing: 3,
  pageCount: 0,
  fromBank: false,
  submitted: 0,
  opensAt: null,
  createdAt: "2026-12-15T00:00:00Z",
} as AdminQuickTestRow;

describe("R-10 bitta ro'yxat", () => {
  it("e'lon qilinmagan qog'oz test 'Tugallash kerak'da, topilmagan ismlar soni bilan", () => {
    const r = offlineRow(offline);
    expect(r.section).toBe("todo");
    expect(r.tag?.label).toBe("2 ta ismi topilmadi");
  });

  it("e'lon qilingani 'Tugagan'da, o'rtacha foiz bilan", () => {
    const r = offlineRow({ ...offline, publishedAt: "2026-12-15T00:00:00Z" });
    expect(r.section).toBe("done");
    expect(r.sub).toBe("Qogʻozda, oʻrtacha 60%");
    expect(r.tag).toBeUndefined();
  });

  it("qoralama tez testda nima yetishmasligi aytiladi; yangisi tepada", () => {
    const a = quickRow(quick);
    expect(a.sub).toBe("Ilovada, kalitda 3 ta javob yoʻq");
    const b = offlineRow(offline);
    expect(inSection([b, a], "todo").map((x) => x.key)).toEqual(["quick:q", "offline:o"]);
  });
});
