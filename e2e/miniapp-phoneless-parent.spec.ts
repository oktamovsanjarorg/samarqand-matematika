import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, internal } from "./api";
import { newTgId, openAsTelegram } from "./telegram";

const API = "http://127.0.0.1:4300/api";

test("BR-S11, T-282: telefoni yo'q o'quvchining ota-onasi ustoz yozgan raqam bilan ulanadi va kabinetni ko'radi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const name = `Telsiz ${Math.random().toString(36).slice(2, 7).replace(/\d/g, "x")}ova`;
  const { id } = await apiPost<{ id: string }>(request, "/admin/students", admin, { fullName: name });
  const mom = `94${String(Date.now()).slice(-7)}`;
  await request.put(`${API}/admin/students/${id}/phones`, {
    headers: admin,
    data: { phone: null, parentPhones: [mom] },
  });
  const { code } = (await (
    await request.get(`${API}/admin/students/${id}/parent-invite`, { headers: admin })
  ).json()) as {
    code: string;
  };
  const parent = { id: newTgId(), first_name: "Ona" };
  const res = await request.post(`${API}/internal/parent-link`, {
    headers: internal(),
    data: { code, from: parent, contact: { phone_number: `998${mom}`, user_id: parent.id } },
  });
  expect(((await res.json()) as { status: string }).status).toBe("approved");

  await openAsTelegram(page, parent);
  const child = page.getByTestId("child");
  await expect(child).toContainText(name);
  // Kabinet yuklandi: kirish holati ko'rinadi (ustoz qabul qilgan, to'lov qilinmagan)
  await expect(child.getByTestId("child-access")).toBeVisible();
  await page.screenshot({ path: "e2e/.results/miniapp-phoneless-parent.png", fullPage: true });
});
