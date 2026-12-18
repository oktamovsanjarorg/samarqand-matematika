import { expect, test, type Locator } from "@playwright/test";
import { adminNav, createStudent, loginAdmin } from "./api";
import { studentFilters } from "./students";

/** Raqamlarni harfga aylantiradi: ismda raqam bo'lmaydi (BR-S01), lekin har ishga tushishda noyob */
const letters = (n: number) =>
  String(n)
    .split("")
    .map((d) => "abcdefghij"[Number(d)])
    .join("");

const texts = async (rows: Locator, pick: RegExp) =>
  (await rows.allInnerTexts()).map((t) => t.match(pick)?.[0] ?? "");

test("T-320: oʻquvchilar ism boʻyicha saralanadi, teskari tartib, tanlov URL va xotirada", async ({
  page,
  request,
}) => {
  const tag = `Srt${letters(Date.now())}`;
  for (const first of ["Botir", "Aziz", "Gʻayrat"])
    await createStudent(request, { fullName: `${first} ${tag}` });

  await loginAdmin(page, request, "students");
  await page.getByPlaceholder("Ism, username yoki telefon").fill(tag);
  const rows = page.getByTestId("student");
  await expect(rows).toHaveCount(3);
  const names = new RegExp(`(Aziz|Botir|Gʻayrat) ${tag}`);

  const sort = page.getByRole("combobox", { name: "Saralash" });
  const flip = () => studentFilters(page, (f) => f.getByRole("button", { name: /Teskarisiga/ }).click());
  await studentFilters(page, () => expect(sort).toHaveValue("name"));
  await expect.poll(() => texts(rows, names)).toEqual([`Aziz ${tag}`, `Botir ${tag}`, `Gʻayrat ${tag}`]);

  await flip();
  await expect(page).toHaveURL(/sort=name\.desc/);
  await expect.poll(() => texts(rows, names)).toEqual([`Gʻayrat ${tag}`, `Botir ${tag}`, `Aziz ${tag}`]);
  await page.screenshot({ path: "e2e/.results/admin-sort-students.png", fullPage: true });

  // Variant tanlansa o'zining standart yo'nalishi bilan; menyudan chiqib qaytilsa tanlov saqlanadi
  await studentFilters(page, () => sort.selectOption("created"));
  await expect(page).toHaveURL(/sort=created\.desc/);
  await adminNav(page, "Guruhlar");
  await adminNav(page, "Bot foydalanuvchilar");
  await studentFilters(page, () => expect(sort).toHaveValue("created"));
});
