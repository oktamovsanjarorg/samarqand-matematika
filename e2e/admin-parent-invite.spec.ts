import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, loginAdmin } from "./api";

const letters = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
const phone9 = () => `97${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;

test("T-231: o'quvchi kartasida ota-ona havolasi: nusxa olish va Telegram'da ulashish", async ({
  page,
  request,
}) => {
  const name = `Havola Bola${letters()}`;
  const admin = await adminHeaders(request);
  const out = await apiPost<{ created: { id: string }[] }>(request, "/admin/students/bulk", admin, {
    text: `${name}, ${phone9()}`,
  });
  const id = out.created[0]?.id ?? "";
  // Test muhitida getMe yo'q: haqiqiy kod saqlanadi, havolaga bot nomi qo'yiladi
  await page.route("**/api/admin/students/*/parent-invite", async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as { code: string };
    await route.fulfill({
      response: res,
      json: { ...body, url: `https://t.me/samarqand_e2e_bot?start=p_${body.code}` },
    });
  });
  await loginAdmin(page, request, `students/${id}?tab=parents`);
  const card = page.getByTestId("parent-invite");
  await expect(card).toContainText(`${name}ning ota-onasimisiz?`);
  await expect(card.getByTestId("parent-invite-link")).toContainText(/start=p_[0-9A-F]{8}/);
  await expect(card.getByRole("button", { name: "Nusxa olish" })).toBeVisible();
  await expect(card.getByRole("link", { name: "Telegramʼda ulashish" })).toHaveAttribute(
    "href",
    /t\.me\/share\/url/,
  );
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/.results/admin-parent-invite.png", fullPage: true });
});
