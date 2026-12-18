import { expect, test } from "@playwright/test";
import { createStudent, requestParentLink } from "./api";
import { violations } from "./axe";
import { openAsTelegram } from "./telegram";

test("BR-PA01: tasdiq kutayotgan ota-ona ma'lumotsiz kutish holatini ko'radi va ustozga yoza oladi", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Kutayotgan Farzand", phone: "998901112371" });
  const parent = await requestParentLink(request, s.tg, "998935550371");
  await openAsTelegram(page, { id: parent.id, first_name: "Ona" }, "/");
  const pending = page.getByTestId("child-pending");
  await expect(pending).toContainText("Soʻrovingiz ustozda");
  await expect(pending).toContainText("Kutayotgan Farzandning ota-onasi sifatida ulanasiz");
  await expect(page.getByTestId("child")).toHaveCount(0);
  expect(await violations(page, "kutish")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/miniapp-parent-pending.png" });

  await page.getByRole("button", { name: /Ustozga yozish/ }).click();
  await page.getByLabel("Ustozga xabar").fill("Iltimos, tasdiqlang");
  await page.getByRole("button", { name: "Yuborish" }).click();
  await expect(page.getByTestId("messages")).toContainText("Iltimos, tasdiqlang");
});
