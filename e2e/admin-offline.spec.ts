import { expect, test, type Page } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

/** Ismda raqam bo'lmaydi: vaqt belgisini harflarga aylantiramiz */
const tag = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

/** T-388: yuborilgan natijani boshqa o'quvchiga o'tkazish; band bo'lsa egalarini almashtirish */
async function moveSentResult(page: Page, t: string) {
  // hasText satri katta-kichik harfni farqlamaydi; almashgandan keyin "Ismli" boshqa qatorda ham chiqadi
  const ismli = page.getByTestId("offline-row").filter({ hasText: new RegExp(`ismli oquvchi${t}`) });
  await ismli.getByRole("button", { name: `ismli oquvchi${t}: boshqasiga` }).click();
  await expect(ismli).toContainText("Natija yuborilgan");
  await ismli.getByLabel(`ismli oquvchi${t}: oʻquvchi`).fill(`Qolgan Oquvchi${t}`);
  await ismli.getByRole("button", { name: new RegExp(`Qolgan Oquvchi${t}`) }).click();
  await expect(ismli).toContainText(`(«Q. Oquvchi${t}») biriktirilgan`);
  await ismli.getByRole("button", { name: "Almashtirish" }).click();
  await expect(ismli.getByRole("button", { name: `ismli oquvchi${t}: boshqasiga` })).toBeVisible();
  await expect(ismli).toContainText(`Qolgan Oquvchi${t}`);
  await expect(page.getByTestId("offline-row").filter({ hasText: `Q. Oquvchi${t}` })).toContainText(
    `Ismli Oquvchi${t}`,
  );
  await expect(page.getByText("3/3 moslangan")).toBeVisible();
}

test("T-181, T-264, BR-G04: ustoz Q1..Qn jadvalini yuklaydi, tekshiradi, saqlaydi, biriktiradi va e'lon qiladi", async ({
  page,
  request,
}) => {
  const t = tag();
  const phone = `99897${String(Date.now()).slice(-7)}`;
  await createStudent(request, { fullName: `Telefonli Oquvchi${t}`, phone });
  await createStudent(request, { fullName: `Ismli Oquvchi${t}` });
  await createStudent(request, { fullName: `Qolgan Oquvchi${t}` });
  const csv = [
    "F.I.O;Telefon;Q1;Q2;Q3;Q4",
    `Boshqacha yozilgan;+${phone};1;1;1;1`,
    `ismli oquvchi${t};;1;0;1;`,
    `Q. Oquvchi${t};;0;0;;1`,
  ].join("\r\n");

  await loginAdmin(page, request, "offline");
  await page.getByLabel("Test nomi").fill(`${E2E_PREFIX}Offline ${t}`);
  await page
    .getByLabel("Excel yoki CSV fayl")
    .setInputFiles({ name: "natija.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByRole("button", { name: "Tahlil qilish" })).toBeDisabled();
  await expect(page.getByText("Avval tahlil turini tanlang.")).toBeVisible();
  await page.getByRole("button", { name: /^Rasch boʻyicha/ }).click();
  await page.getByRole("button", { name: "Tahlil qilish" }).click();
  const preview = page.getByTestId("offline-preview");
  await expect(preview).toContainText("3 qator, 2 tasi oʻquvchiga moslandi");
  await expect(preview.getByTestId("offline-row").first()).toContainText(`Telefonli Oquvchi${t}`);
  await expect(preview).toContainText("Q1..Qn jadval · 4 savol");
  await page.getByLabel("Fan boʻlimlari").fill("Algebra: 1, 2\nGeometriya: 3-5");
  await expect(page.getByText("testda 4 ta savol, 5 yoʻq")).toBeVisible();
  await expect(page.getByRole("button", { name: "Saqlash" })).toBeDisabled();
  await page.getByLabel("Fan boʻlimlari").fill("Algebra: 1, 2\nGeometriya: 3-4");
  await page.screenshot({ path: "e2e/.results/admin-offline-preview.png", fullPage: true });
  await page.getByRole("button", { name: "Saqlash" }).click();

  await expect(page.getByText("2/3 moslangan")).toBeVisible();
  await page.getByLabel(`Q. Oquvchi${t}: oʻquvchi`).fill(`Qolgan Oquvchi${t}`);
  await page.getByRole("button", { name: new RegExp(`Qolgan Oquvchi${t}`) }).click();
  await expect(page.getByText("3/3 moslangan")).toBeVisible();
  await expect(page.getByTestId("offline-row").first()).toContainText("100%");
  await expect(page.getByTestId("offline-sections")).toContainText("Algebra (1–2)");
  await page
    .getByTestId("offline-row")
    .filter({ hasText: `ismli oquvchi${t}` })
    .locator("button[aria-expanded]")
    .click();
  const card = page.getByTestId("offline-card");
  await expect(card).toContainText("Algebra · 1/2");
  await expect(card).toContainText("Eng zaif boʻlim");
  // T-264: e'lon qilinmaguncha ogohlantirish, "E'lon qilish" natijani ochadi va xabar yuboradi
  await expect(page.getByTestId("offline-unpublished")).toContainText("oʻquvchi va ota-ona hali koʻrmaydi");
  await page.screenshot({ path: "e2e/.results/admin-offline-unpublished.png", fullPage: true });
  await page.getByRole("button", { name: "Eʼlon qilish" }).click();
  await expect(page.getByText(/Yuborildi: \d+ oʻquvchi/)).toBeVisible();
  await expect(page.getByTestId("offline-unpublished")).toBeHidden();
  await expect(page.getByRole("button", { name: "Xabar yuborish" })).toBeDisabled();
  await page.screenshot({ path: "e2e/.results/admin-offline-test.png", fullPage: true });

  await moveSentResult(page, t);
});

test("T-181: tanilmagan fayl saqlanmaydi, sababi ko'rinadi", async ({ page, request }) => {
  await loginAdmin(page, request, "offline");
  await page.getByLabel("Test nomi").fill(`${E2E_PREFIX}Xato`);
  await page
    .getByLabel("Excel yoki CSV fayl")
    .setInputFiles({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("Ism;A\nAli;abc") });
  await page.getByRole("button", { name: /^Rasch boʻyicha/ }).click();
  await page.getByRole("button", { name: "Tahlil qilish" }).click();
  await expect(page.getByText("Fayl tanilmadi")).toBeVisible();
  await expect(page.getByRole("button", { name: "Saqlash" })).toHaveCount(0);
});

test("T-165, T-181: eski Excel (.xls) fayldan natija: son katak va bo'sh katak to'g'ri o'qiladi", async ({
  page,
  request,
}) => {
  await loginAdmin(page, request, "offline");
  await page.getByLabel("Test nomi").fill(`${E2E_PREFIX}Xls ${tag()}`);
  // xlwt bilan yaratilgan haqiqiy BIFF8 fayl (apps/admin/src/lib/fixtures/make-xls.py)
  await page.getByLabel("Excel yoki CSV fayl").setInputFiles("e2e/fixtures/offline-results.xls");
  await page.getByRole("button", { name: /^Rasch boʻyicha/ }).click();
  await page.getByRole("button", { name: "Tahlil qilish" }).click();
  const preview = page.getByTestId("offline-preview");
  await expect(preview).toContainText("2 qator");
  await expect(preview.getByTestId("offline-row").first()).toContainText("75%");
  await page.screenshot({ path: "e2e/.results/admin-offline-xls.png", fullPage: true });
  await expect(page.getByRole("button", { name: "Saqlash" })).toBeEnabled();
});

test("T-182, T-285: reyting tabi moslangan o'quvchilarni o'rtacha ball bo'yicha ko'rsatadi", async ({
  page,
  request,
}) => {
  const t = tag();
  await createStudent(request, { fullName: `Reyting Birinchi${t}` });
  await createStudent(request, { fullName: `Reyting Ikkinchi${t}` });
  const admin = await adminHeaders(request);
  await apiPost(request, "/admin/offline-tests", admin, {
    title: `${E2E_PREFIX}Reyting ${t}`,
    date: "2026-11-25",
    csv: `Ism;Q1;Q2;Q3\nReyting Ikkinchi${t};1;0;0\nReyting Birinchi${t};1;1;1`,
    sections: [],
  });
  await loginAdmin(page, request, "offline");
  await page.getByRole("tab", { name: "Reyting" }).click();
  await page.getByRole("button", { name: "Hammasi" }).click();
  const list = page.getByTestId("offline-ranking");
  const first = list.getByRole("listitem").filter({ hasText: `Reyting Birinchi${t}` });
  const second = list.getByRole("listitem").filter({ hasText: `Reyting Ikkinchi${t}` });
  await expect(first).toContainText("1 ta test");
  const all = await list.getByRole("listitem").allInnerTexts();
  const pos = (name: string) => all.findIndex((x) => x.includes(name));
  expect(pos(`Reyting Birinchi${t}`)).toBeLessThan(pos(`Reyting Ikkinchi${t}`));
  await expect(second).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-offline-ranking.png", fullPage: true });

  // T-310: reyting natija foizi bo'yicha (ball / eng ko'p ball); hisob turi test yuklanayotganda tanlanadi
  await expect(first).toContainText("100%");
  await expect(page.getByRole("button", { name: "Oddiy (toʻgʻri javoblar)" })).toHaveCount(0);
});

test("T-267: o'quvchini barcha offline testlardan qidirish, PDF tanlansa sababi", async ({
  page,
  request,
}) => {
  const t = tag();
  const admin = await adminHeaders(request);
  for (const [title, date] of [
    ["Birinchi", "2026-11-01"],
    ["Ikkinchi", "2026-11-20"],
  ])
    await apiPost(request, "/admin/offline-tests", admin, {
      title: `${E2E_PREFIX}${title} ${t}`,
      date,
      csv: `Ism;Q1;Q2\nQidiriladigan Bola${t};1;0\nBoshqa Bola${t};1;1\n`,
      sections: [],
    });
  await loginAdmin(page, request, "offline");
  await page.getByLabel("Oʻquvchini barcha testlardan qidirish").fill(`bola${t} qidiriladigan`);
  const found = page.getByTestId("offline-found");
  await expect(found.getByRole("link")).toHaveCount(2);
  await expect(found.getByRole("link").first()).toContainText(`Ikkinchi ${t}`);
  await expect(found.getByRole("link").first()).toContainText("2-oʻrin, 2 kishidan");
  await page.screenshot({ path: "e2e/.results/admin-offline-find.png", fullPage: true });

  await page.getByLabel("Oʻquvchini barcha testlardan qidirish").fill("");
  await page
    .getByLabel("Excel yoki CSV fayl")
    .setInputFiles({ name: "natija.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\n") });
  await expect(page.getByRole("alert")).toContainText("PDF fayldagi jadvalni aniq oʻqib boʻlmaydi");
});

test("T-284: offline testga bir nechta guruh belgilanadi; ro'yxat va sahifada ikkala guruh", async ({
  page,
  request,
}) => {
  const t = tag();
  const admin = await adminHeaders(request);
  const a = `${E2E_PREFIX}Ertalab ${t}`;
  const b = `${E2E_PREFIX}Kechki ${t}`;
  await apiPost(request, "/admin/groups", admin, { name: a });
  await apiPost(request, "/admin/groups", admin, { name: b });
  await loginAdmin(page, request, "offline");
  await page.getByLabel("Test nomi").fill(`${E2E_PREFIX}Ikki guruh ${t}`);
  const picks = page.getByRole("group", { name: "Guruhlar" });
  await picks.getByRole("button", { name: a }).click();
  await picks.getByRole("button", { name: b }).click();
  await expect(picks.getByRole("button", { name: a })).toHaveAttribute("aria-pressed", "true");
  await page
    .getByLabel("Excel yoki CSV fayl")
    .setInputFiles({ name: "n.csv", mimeType: "text/csv", buffer: Buffer.from("Ism;Q1;Q2\nBirov;1;0\n") });
  await page.getByRole("button", { name: /^Rasch boʻyicha/ }).click();
  await page.getByRole("button", { name: "Tahlil qilish" }).click();
  await page.screenshot({ path: "e2e/.results/admin-offline-groups.png", fullPage: true });
  await page.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.getByRole("heading", { name: `${E2E_PREFIX}Ikki guruh ${t}` })).toBeVisible();
  await expect(page.getByText(`${a}, ${b}`)).toBeVisible();
});

test("T-310: tahlil turi oldindan so'raladi; oddiy hisobda ball = to'g'ri javoblar soni, Rasch jadvali yo'q", async ({
  page,
  request,
}) => {
  const t = tag();
  await loginAdmin(page, request, "offline");
  await page.getByLabel("Test nomi").fill(`${E2E_PREFIX}Oddiy ${t}`);
  await page.getByLabel("Excel yoki CSV fayl").setInputFiles({
    name: "o.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Ism;Q1;Q2;Q3\nAli;1;1;0\nVali;1;0;0\n"),
  });
  await page.getByRole("button", { name: /^Oddiy/ }).click();
  await page.getByRole("button", { name: "Tahlil qilish" }).click();
  const preview = page.getByTestId("offline-preview");
  await expect(preview).toContainText("oddiy hisob: har toʻgʻri javob 1 ball");
  await expect(preview.getByTestId("offline-row").first()).toContainText("Ali");
  await page.screenshot({ path: "e2e/.results/admin-offline-plain-preview.png", fullPage: true });
  await page.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.getByRole("heading", { name: `${E2E_PREFIX}Oddiy ${t}` })).toBeVisible();
  await expect(page.getByTestId("offline-tiles")).toContainText("Oʻrtacha ball (oddiy)");
  await expect(page.getByTestId("offline-tiles")).toContainText("1,5 / 3");
  await expect(page.getByRole("heading", { name: "Rasch tahlili" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Darajalar" })).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-offline-plain.png", fullPage: true });
});
