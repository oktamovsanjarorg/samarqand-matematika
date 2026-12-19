import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("T-244, BR-G01: yangi o'quvchi qabul qilinib qo'shiladi, boshqa guruhdan ko'chirish tasdiq bilan", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
  const [from, to] = [`${E2E_PREFIX}Eski ${stamp}`, `${E2E_PREFIX}Yangi ${stamp}`];
  const a = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name: from });
  const b = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name: to });
  const [moved, fresh] = [`Kochuvchi Talaba${stamp}`, `Yangi Talaba${stamp}`];
  for (const fullName of [moved, fresh]) await createStudent(request, { groupless: true, fullName });
  const find = async (q: string) =>
    (
      (await (await request.get(`${API}/admin/students?filter=all&q=${q}`, { headers: admin })).json()) as {
        id: string;
      }[]
    )[0]?.id ?? "";
  const movedId = await find(encodeURIComponent(moved));
  await apiPost(request, `/admin/students/${movedId}/accept`, admin, { groupId: a.id });

  await loginAdmin(page, request, `groups/${b.id}?bolim=oquvchilar`);
  const members = page.getByTestId("members");
  const search = page.getByLabel("Oʻquvchini qidirish");
  const candidate = (n: string) => page.getByTestId("candidate").filter({ hasText: n });

  await search.fill(`Yangi Talaba${stamp}`);
  await expect(candidate(fresh)).toContainText("Yangi: qoʻshilganda qabul qilinadi");
  await candidate(fresh).getByRole("button", { name: "Qabul qilib qoʻshish" }).click();
  await expect(members).toContainText(fresh);

  await search.fill(`Kochuvchi Talaba${stamp}`);
  await expect(candidate(moved)).toContainText(`Hozir: ${from}`);
  await candidate(moved).getByRole("button", { name: "Koʻchirish" }).click();
  await expect(candidate(moved)).toContainText(`«${from}» guruhidan chiqib, shu guruhga oʻtadi`);
  await page.screenshot({ path: "e2e/.results/admin-group-add.png", fullPage: true });
  await expect(members).not.toContainText(moved);
  await candidate(moved).getByRole("button", { name: "Ha, koʻchirish" }).click();
  await expect(members).toContainText(moved);

  // Kartada ham: guruh almashtirish tasdiqsiz bajarilmaydi
  await page.goto(`http://127.0.0.1:5191/admin/students/${movedId}?tab=settings`);
  const open = () => page.getByRole("button", { name: /^Guruhini almashtirish/ }).click();
  await open();
  const select = page.getByLabel("Guruh", { exact: true });
  await select.selectOption({ label: from });
  const confirm = page.getByTestId("move-confirm");
  await expect(confirm).toContainText(`«${to}» guruhidan «${from}» guruhiga koʻchirilsinmi?`);
  await confirm.getByRole("button", { name: "Yoʻq" }).click();
  await expect(select.locator("option:checked")).toHaveText(to);
  await select.selectOption({ label: from });
  await confirm.getByRole("button", { name: "Ha, koʻchirish" }).click();
  await expect(confirm).toHaveCount(0);
  await page.reload();
  await open();
  await expect(page.getByLabel("Guruh", { exact: true }).locator("option:checked")).toHaveText(from);
});
