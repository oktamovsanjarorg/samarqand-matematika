import { describe, expect, it } from "vitest";
import { parseSchedule, scheduleHint } from "./schedule";

describe("guruh jadvali (T-269)", () => {
  it("prod'dagi yozuvlar", () => {
    expect(parseSchedule("Seshanba, Payshanba, Shanba 14:00")).toEqual({ days: [2, 4, 6], minutes: 840 });
    expect(parseSchedule("Seshanba, Payshanba, Shanba")).toEqual({ days: [2, 4, 6], minutes: null });
    expect(parseSchedule("Dushanba, Seshanba")).toEqual({ days: [1, 2], minutes: null });
    expect(parseSchedule("Dushanba, Chorshanba, Juma")).toEqual({ days: [1, 3, 5], minutes: null });
    // Tire bilan uchta kun: oraliq emas, ro'yxat
    expect(parseSchedule("Dushanba-Chorshanba-Juma 14:00")).toEqual({ days: [1, 3, 5], minutes: 840 });
    expect(parseSchedule("Se/Pay/Shan/08:30")).toEqual({ days: [2, 4, 6], minutes: 510 });
  });

  it("qisqa nomlar, nuqtali vaqt, har kuni, yakshanba", () => {
    expect(parseSchedule("Du/Chor/Ju 09:00")).toEqual({ days: [1, 3, 5], minutes: 540 });
    expect(parseSchedule("Seshanba va payshanba, 14.00")).toEqual({ days: [2, 4], minutes: 840 });
    expect(parseSchedule("Har kuni 8:00").days).toHaveLength(7);
    expect(parseSchedule("Yakshanba")).toEqual({ days: [0], minutes: null });
  });

  it("toq va juft kunlar (juft juma emas)", () => {
    expect(parseSchedule("Toq kunlar 14:00")).toEqual({ days: [1, 3, 5], minutes: 840 });
    expect(parseSchedule("Juft kunlari 14:00")).toEqual({ days: [2, 4, 6], minutes: 840 });
    expect(parseSchedule("Juma 14:00").days).toEqual([5]);
  });

  it("hafta oralig'i; ikki kunli tire ro'yxat", () => {
    expect(parseSchedule("Du-Shan 9:00").days).toEqual([1, 2, 3, 4, 5, 6]);
    expect(parseSchedule("Du – Ju 15:00-17:00")).toEqual({ days: [1, 2, 3, 4, 5], minutes: 900 });
    expect(parseSchedule("Seshanbadan shanbagacha").days).toEqual([2, 3, 4, 5, 6]);
    expect(parseSchedule("Se-Pay 14:00").days).toEqual([2, 4]);
  });

  it("kirillcha yozuv", () => {
    expect(parseSchedule("Ду/Чор/Жу 14:00")).toEqual({ days: [1, 3, 5], minutes: 840 });
    expect(parseSchedule("Жуфт кунлар").days).toEqual([2, 4, 6]);
    expect(parseSchedule("Ҳар куни 8:00").days).toHaveLength(7);
  });

  it("tushunilmasa kunlar noma'lum", () => {
    expect(parseSchedule("ertalab")).toEqual({ days: null, minutes: null });
    expect(parseSchedule(null)).toEqual({ days: null, minutes: null });
  });

  it("izoh: hafta dushanbadan, vaqt ikki xonali; bo'sh yoki tushunilmagan jadvalda ogohlantirish", () => {
    expect(scheduleHint("Se/Pay/Shan/08:30")).toEqual({
      ok: true,
      text: "Dars kunlari: seshanba, payshanba, shanba · 08:30",
    });
    expect(scheduleHint("Yak/Du 9.05")).toEqual({
      ok: true,
      text: "Dars kunlari: dushanba, yakshanba · 09:05",
    });
    expect(scheduleHint("Har kuni")).toEqual({ ok: true, text: "Dars kunlari: har kuni" });
    expect(scheduleHint("ertalab 10:00")).toEqual({
      ok: false,
      text: "Kunlar tushunilmadi: davomat olinmagani eslatilmaydi",
    });
    for (const empty of ["", "  ", null, undefined])
      expect(scheduleHint(empty)).toEqual({
        ok: false,
        text: "Jadval yozilmasa, davomat olinmagani eslatilmaydi",
      });
  });
});
