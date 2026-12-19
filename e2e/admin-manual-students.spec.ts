import { expect, test } from "@playwright/test";
import { apiPost, createStudent, loginAdmin } from "./api";

const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
const phone9 = () => `93${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;

test("T-186, T-297, BR-S07, BR-S11: ustoz o'quvchini qo'lda kiritadi, o'quvchi raqamini ulashib tasdiqlasa bog'lanadi", async ({
  page,
  request,
}) => {
  const stamp = letters();
  const name = `Qoʻlda Kiritilgan${stamp}`;
  const phone = phone9();
  await loginAdmin(page, request, "students");

  await page.getByRole("button", { name: "Oʻquvchi qoʻshish" }).click();
  const form = page.getByTestId("manual-add");
  await form.getByRole("tab", { name: "Roʻyxat bilan" }).click();
  // T-297: telefon ixtiyoriy, tartib raqami tashlanadi; xatolar yuborishdan oldin ko'rinadi
  const list = form.getByLabel("Oʻquvchilar roʻyxati");
  await list.fill(`1. ${name}, ${phone}\n2. Telefonsiz Bola${stamp}\nBittaism, 901112233`);
  await expect(form.getByTestId("manual-check")).toContainText("2 ta oʻquvchi qoʻshiladi, 1 ta qatorda xato");
  await expect(form.getByTestId("manual-check")).toContainText("3-qator «Bittaism, 901112233»");
  await form.getByRole("button", { name: "2 ta oʻquvchini qoʻshish" }).click();
  const result = page.getByTestId("manual-result");
  await expect(result).toContainText("2 ta oʻquvchi qoʻshildi");
  await expect(result).toContainText("3-qator «Bittaism, 901112233»");
  await expect(list).toHaveValue("Bittaism, 901112233");
  await page.screenshot({ path: "e2e/.results/admin-manual-add.png", fullPage: true });

  await page.keyboard.press("Escape");
  await page.getByPlaceholder("Ism, username yoki telefon").fill(stamp);
  const row = page.getByTestId("student").filter({ hasText: name });
  await expect(row).toContainText("botga kirmagan");
  await expect(row).toContainText(`+998${phone}`);

  // O'quvchi botga kirib o'zi boshqa ism yozsa ham, raqam mos: "men shu o'quvchiman" deb tasdiqlaydi (BR-S11)
  const s = await createStudent(request, {
    groupless: true,
    fullName: `Boshqa Ism${stamp}`,
    phone: `998${phone}`,
  });
  const res = await request.get("http://127.0.0.1:4300/api/me/profile", { headers: s.headers });
  const me = (await res.json()) as { match: { self: { id: string }[] } | null };
  const manualId = me.match?.self[0]?.id ?? "";
  await apiPost(request, "/me/phone-match", s.headers, { answer: "self", id: manualId });
  // T-277: darhol birlashmaydi: yangi o'quvchi kartasida "o'zi tanladi" bilan, ustoz "Ha, shu" ni bosadi
  await page.goto("http://127.0.0.1:5191/admin/students?filter=new");
  const card = page.getByTestId("newcomer").filter({ hasText: `Boshqa Ism${stamp}` });
  const box = card.getByTestId("merge-candidates");
  await expect(box).toContainText("Oʻquvchi oʻzi shu yozuvni tanladi");
  await expect(box).toContainText("Tasdiqlaysizmi?");
  await page.screenshot({ path: "e2e/.results/admin-claim.png" });
  await box.getByRole("button", { name: `Ha, ${name}` }).click();
  await expect(card).toHaveCount(0);
  await page.goto("http://127.0.0.1:5191/admin/students");
  await page.getByPlaceholder("Ism, username yoki telefon").fill(stamp);
  // Bog'langan yozuv bitta qoldi; ikkinchisi telefonsiz qo'shilgan bola (T-297)
  await expect(page.getByTestId("student")).toHaveCount(2);
  await expect(page.getByTestId("student").filter({ hasText: `Telefonsiz Bola${stamp}` })).toHaveCount(1);
  await expect(row).not.toContainText("botga kirmagan");
  await page.screenshot({ path: "e2e/.results/admin-manual-linked.png" });
});
