import { downloadText } from "./download";
import { expect, test } from "@playwright/test";
import { createStudent, loginAdmin, requestParentLink } from "./api";
import { studentFilters } from "./students";

const unique = () => Math.random().toString(36).slice(2, 7).replace(/\d/g, "x");

test.describe("Admin: o'quvchilar", () => {
  test("BR-S03, T-185, T-078, T-110, T-202: yangi kirgan ko'rib chiqiladi, guruhsiz qabul qilinadi, kartada kirish tanlovi yo'q", async ({
    page,
    request,
  }) => {
    const name = `Sardor ${unique()}ov`;
    await createStudent(request, { fullName: name, phone: "998901234567" });
    await loginAdmin(page, request, "students?filter=new");

    // Eski havola ko'rib chiqish navbatiga o'tadi
    await expect(page).toHaveURL(/\/students\/review$/);
    await expect(page.getByRole("heading", { level: 1, name: "Koʻrib chiqish" })).toBeVisible();
    const card = page.getByTestId("newcomer").filter({ hasText: name });
    await expect(card).toContainText("+998901234567");
    await page.screenshot({ path: "e2e/.results/admin-students-inbox.png", fullPage: true });
    await card.getByRole("button", { name: "Guruhsiz qabul qilish" }).click();
    await expect(card).toHaveCount(0);

    // T-110: qabul qilingan, lekin to'lamagan o'quvchi "To'lamagan" ro'yxatida, belgi bilan
    await page.getByTestId("back-link").click();
    await studentFilters(page, (f) => f.getByRole("button", { name: "Toʻlamagan" }).click());
    await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
    const unpaid = page.getByTestId("student").filter({ hasText: name });
    await expect(unpaid).toContainText("toʻlov qilinmagan");
    await expect(unpaid).not.toContainText("ota-ona yoʻq");
    await page.screenshot({ path: "e2e/.results/admin-students-unpaid.png" });

    // BR-S13: "Guruhsiz" guruh emas: chiplarda yo'q, alohida "Guruhga qo'shilmaganlar" qatorida
    await studentFilters(page, async (f) => {
      await f.getByRole("group", { name: "Toʻlov holati" }).getByRole("button", { name: "Hammasi" }).click();
      await expect(f.getByRole("button", { name: "Guruhsiz", exact: true })).toHaveCount(0);
    });
    await expect(page.getByTestId("ungrouped")).toContainText("guruhga qoʻshilmagan");
    await page.getByTestId("ungrouped").click();
    await expect(
      page.getByRole("button", { name: "Filtrni olib tashlash: Guruhga qoʻshilmaganlar" }),
    ).toBeVisible();
    await expect(page.getByTestId("student").filter({ hasText: name })).toContainText("guruhsiz");
    await page.screenshot({ path: "e2e/.results/admin-students.png", fullPage: true });

    // T-078: qidiruv natijasi Excel'ga, telefon matn ko'rinishida
    await expect(page.getByTestId("student")).toHaveCount(1);
    await page.getByRole("button", { name: "Filtr va saralash" }).click();
    const csv = await downloadText(page, page.getByRole("button", { name: "Excelʼga yuklab olish" }));
    expect(csv.name).toBe("Oʻquvchilar.xlsx");
    expect(csv.text).toContain("Ism;Telegram;Telefon;Ota-ona telefoni;Guruh;Obuna tugashi");
    expect(csv.text).toContain(`${name};`);
    expect(csv.text).toContain(";998 90 123 45 67;");

    await page.getByRole("button", { name: "Roʻyxatni koʻrsatish" }).click();

    // T-202: kartada kirish rejimi tanlovi yo'q
    await page.getByTestId("student").filter({ hasText: name }).getByRole("link").click();
    await expect(page.getByTestId("card-status")).toContainText("Toʻlov qilinmagan");
    await expect(page.getByText("Kirish:")).toHaveCount(0);
    await expect(page.getByRole("option", { name: "Bepul ochiq" })).toHaveCount(0);
    await page.screenshot({ path: "e2e/.results/admin-student-header.png" });
  });
});

test.describe("Admin: begona o'quvchi", () => {
  test("T-185: begona yangi kirgan bloklanadi va ro'yxatda belgisi bor", async ({ page, request }) => {
    const name = `Begona ${unique()}ov`;
    await createStudent(request, { fullName: name, phone: "998901112299" });
    await loginAdmin(page, request, "students?filter=new");
    const card = page.getByTestId("newcomer").filter({ hasText: name });
    await card.getByRole("button", { name: "Bloklash" }).click();
    await expect(card).toHaveCount(0);
    await page.getByTestId("back-link").click();
    await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
    await expect(page.getByTestId("student").filter({ hasText: name })).toContainText("bloklangan");

    // T-187: kartada Sozlamalar tabidan sabab bilan qayta bloklash va chiqarish
    await page.getByTestId("student").filter({ hasText: name }).getByRole("link").click();
    await expect(page.getByTestId("student")).toContainText("bloklangan");
    await page.getByRole("tab", { name: "Oila" }).click();
    await page.getByRole("button", { name: /^Kirishini yopish/ }).click();
    const control = page.getByTestId("block-control");
    await expect(control).toContainText("Bloklangan: Begona");
    await control.getByRole("button", { name: "Blokdan chiqarish" }).click();
    await control.getByRole("button", { name: "Bloklash…" }).click();
    await control.getByPlaceholder("Sabab (faqat sizga koʻrinadi)").fill("Toʻlov qilmadi");
    await control.getByRole("button", { name: "Bloklashni tasdiqlash" }).click();
    await expect(control).toContainText("Bloklangan: Toʻlov qilmadi");
    await page.screenshot({ path: "e2e/.results/admin-student-settings.png", fullPage: true });
    await page.keyboard.press("Escape");
    await page.getByRole("tab", { name: "Natija" }).click();
    await expect(page.getByText("Natija hali yoʻq")).toBeVisible();
    await page.screenshot({ path: "e2e/.results/admin-student-results.png", fullPage: true });
  });
});

test.describe("Admin: o'quvchini o'chirish", () => {
  test("BR-S08, T-201: ustoz qabul qilingan o'quvchini kartadan tasdiq bilan o'chiradi", async ({
    page,
    request,
  }) => {
    const name = `Ketgan ${unique()}ov`;
    await createStudent(request, { fullName: name, phone: "998901113388" });
    await loginAdmin(page, request, "students?filter=new");
    await page
      .getByTestId("newcomer")
      .filter({ hasText: name })
      .getByRole("button", { name: "Guruhsiz qabul qilish" })
      .click();
    await page.getByTestId("back-link").click();
    await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
    await page.getByTestId("student").filter({ hasText: name }).getByRole("link").click();
    await page.getByRole("tab", { name: "Oila" }).click();
    await page.getByRole("button", { name: /^Oʻquvchini oʻchirish/ }).click();

    const sheet = page.getByTestId("student-sheet");
    await sheet.getByRole("button", { name: "Oʻquvchini oʻchirish" }).click();
    const confirm = page.getByTestId("delete-student");
    await expect(confirm).toContainText(`«${name}» test natijalari`);
    await expect(confirm).toContainText("30 kun ichida tiklash mumkin");
    await expect(confirm).not.toContainText("qaytarib boʻlmaydi");
    await page.screenshot({ path: "e2e/.results/admin-student-delete.png", fullPage: true });
    await confirm.getByRole("button", { name: "Bekor qilish" }).click();
    await expect(confirm).toHaveCount(0);
    await sheet.getByRole("button", { name: "Oʻquvchini oʻchirish" }).click();
    await confirm.getByRole("button", { name: "Ha, oʻchirish" }).click();

    await expect(page).toHaveURL(/\/students$/);
    await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
    await expect(page.getByTestId("student").filter({ hasText: name })).toHaveCount(0);

    // T-262: axlat qutisidan tiklanadi va ro'yxatga qaytadi
    await page.goto("http://127.0.0.1:5191/admin/trash");
    const row = page.getByTestId("trash-row").filter({ hasText: name });
    await expect(row).toContainText("Oʻquvchi");
    await page.screenshot({ path: "e2e/.results/admin-student-trash.png" });
    await row.getByRole("button", { name: "Tiklash" }).click();
    await expect(row).toHaveCount(0);
    await page.goto("http://127.0.0.1:5191/admin/students");
    await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
    await expect(page.getByTestId("student").filter({ hasText: name })).toHaveCount(1);
  });
});

test.describe("Admin: ota-onalar", () => {
  test("BR-S05, BR-S06: shubha belgisi ko'rinadi, rad etish sabab talab qiladi, tasdiqlash", async ({
    page,
    request,
  }) => {
    const a = await createStudent(request, { fullName: `Laylo ${unique()}va`, phone: "998935550001" });
    const bName = `Nodir ${unique()}ov`;
    const b = await createStudent(request, { fullName: bName, phone: "998935550002" });
    await requestParentLink(request, a.tg, "998935550001");
    await requestParentLink(request, b.tg, "998977770002");
    await loginAdmin(page, request, "parents");

    const suspicious = page.getByTestId("parent-link").filter({ hasText: "+998935550001" });
    await expect(suspicious.getByText("Raqami oʻquvchi raqami bilan bir xil")).toBeVisible();
    await suspicious.getByRole("button", { name: "Rad etish", exact: true }).click();
    const confirm = suspicious.getByRole("button", { name: "Rad etishni tasdiqlash" });
    await expect(confirm).toBeDisabled();
    await suspicious.getByPlaceholder("Sabab (ota-onaga yuboriladi)").fill("Raqam oʻquvchiniki");
    await confirm.click();
    await expect(suspicious).toHaveCount(0);

    const ok = page.getByTestId("parent-link").filter({ hasText: "+998977770002" });
    await ok.getByRole("button", { name: "Tasdiqlash" }).click();
    await expect(ok).toHaveCount(0);
    await page.getByRole("tab", { name: "Tasdiqlangan" }).click();
    await expect(page.getByTestId("parent-link").filter({ hasText: "+998977770002" })).toBeVisible();
    await page.getByRole("tab", { name: "Rad etilgan" }).click();
    await expect(page.getByText("Sabab: Raqam oʻquvchiniki").first()).toBeVisible();
    await page.screenshot({ path: "e2e/.results/admin-parents.png", fullPage: true });

    // T-123: tasdiqlangan ota-ona telefoni o'quvchi kartasida, qo'ng'iroq havolasi bilan
    await page.goto("http://127.0.0.1:5191/admin/students");
    await page.getByPlaceholder("Ism, username yoki telefon").fill(bName);
    await page
      .locator('[data-testid="student"]:not([data-role="parent"])')
      .filter({ hasText: bName })
      .getByRole("link")
      .click();
    // T-299, R-08: ota-ona telefonlari "Oila" bo'limida
    await page.getByRole("tab", { name: "Oila" }).click();
    const card = page.getByTestId("parent-phones");
    await expect(card.getByRole("link", { name: "+998977770002 ota-ona" })).toHaveAttribute(
      "href",
      "tel:+998977770002",
    );
    await page.screenshot({ path: "e2e/.results/admin-student-parent-phone.png" });
  });
});

test.describe("Admin: oʻquvchi mezoni", () => {
  test("BR-S12: qabul qilinmagan begona «qabul qilinmagan» belgili va oʻquvchilar sonida yoʻq", async ({
    page,
    request,
  }) => {
    const name = `Mehmon ${unique()}ov`;
    await createStudent(request, { fullName: name, phone: "998901112277" });
    await loginAdmin(page, request, "students");
    await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
    const row = page.getByTestId("student").filter({ hasText: name });
    await expect(row).toContainText("qabul qilinmagan");
    await expect(page.getByText("0 ta oʻquvchi")).toBeVisible();
    await page.screenshot({ path: "e2e/.results/admin-students-guest.png" });
    // BR-S13: "Guruhga qo'shilmaganlar" navbatida faqat qabul qilinganlar, begona yo'q
    await loginAdmin(page, request, "students?group=none");
    await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
    await expect(row).toHaveCount(0);
  });
});
