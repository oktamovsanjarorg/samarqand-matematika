import { PrismaClient } from "@samarqand/db";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { internalKey, signInitData } from "@samarqand/shared/server";
import { E2E_OWNER } from "../playwright.config";
import { E2E_PREFIX, newTgId } from "./telegram";

const API = "http://127.0.0.1:4300/api";
const token = () => process.env.BOT_TOKEN ?? "";
export const internal = () => ({ "x-internal-key": internalKey(token()) });

/** Bot /admin buyrug'idagidek bir martalik kirish havolasi */
export async function adminLink(request: APIRequestContext) {
  const res = await request.post(`${API}/internal/admin-login-link`, {
    headers: internal(),
    data: { id: newTgId(), first_name: "Ustoz", username: E2E_OWNER },
  });
  expect(res.ok()).toBe(true);
  const { url } = (await res.json()) as { url: string | null };
  expect(url).toContain("#t=");
  return url as string;
}

/** R-06: admin karkasi: telefonda pastki menyuning "Yana" tabi, kompyuterda yon menyu */
export function adminShell(page: Page) {
  return page
    .getByRole("navigation", { name: "Pastki menyu" })
    .getByRole("link", { name: "Yana", exact: true })
    .or(page.getByRole("navigation", { name: "Boʻlimlar" }))
    .first();
}

export async function loginAdmin(page: Page, request: APIRequestContext, path = "") {
  await page.goto(await adminLink(request));
  await expect(adminShell(page)).toBeVisible();
  if (path) await page.goto(`http://127.0.0.1:5191/admin/${path}`);
}

/** Shu Telegram foydalanuvchisi uchun /admin havolasi (yordamchi sifatida kirish, T-199) */
export async function adminLinkFor(request: APIRequestContext, tg: number) {
  const res = await request.post(`${API}/internal/admin-login-link`, {
    headers: internal(),
    data: { id: tg, first_name: "Yordamchi" },
  });
  const { url } = (await res.json()) as { url: string | null };
  expect(url).toContain("#t=");
  return url as string;
}

/** Admin JWT (API orqali kontent yaratish uchun) */
export async function adminHeaders(request: APIRequestContext) {
  const t = new URL(await adminLink(request)).hash.replace("#t=", "");
  const res = await request.post(`${API}/auth/admin-link`, { data: { token: t } });
  return { authorization: `Bearer ${((await res.json()) as { token: string }).token}` };
}

/** Bot raqamni qabul qilgandagidek (request_contact) */
export const sharePhone = (request: APIRequestContext, tg: number, phone: string) =>
  request.post(`${API}/internal/user-phone`, {
    headers: internal(),
    data: { from: { id: tg, first_name: "O" }, contact: { phone_number: phone, user_id: tg } },
  });

export async function apiPost<T>(
  request: APIRequestContext,
  path: string,
  headers: Record<string, string>,
  data: object,
) {
  const res = await request.post(`${API}${path}`, { headers, data });
  expect(res.ok(), `${path}: ${res.status()}`).toBe(true);
  return (await res.json()) as T;
}

/**
 * t1218: ustoz qabul qilib faol guruhga qo'shgan o'quvchi (a'zo): hamma o'quvchi endpoint'lari ochiq.
 * Guruh nomi E2E_PREFIX bilan: teardown o'chiradi
 */
export async function joinGroup(tg: number, groupName = `${E2E_PREFIX}aʼzolik guruhi`) {
  const prisma = new PrismaClient();
  try {
    const group =
      (await prisma.group.findFirst({ where: { name: groupName, isActive: true } })) ??
      (await prisma.group.create({ data: { name: groupName } }));
    const user = await prisma.user.findUniqueOrThrow({
      where: { telegramId: BigInt(tg) },
      select: { id: true },
    });
    await prisma.studentProfile.upsert({
      where: { userId: user.id },
      update: { acceptedAt: new Date(), groupId: group.id },
      create: { userId: user.id, acceptedAt: new Date(), groupId: group.id },
    });
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * Ilovani ochgan o'quvchi (API orqali): ism va telefon ixtiyoriy. Standart a'zo (qabul qilingan, guruhda);
 * groupless: true: yangi, qabul qilinmagan hisob (t1218: unga faqat "guruhga qo'shilmagansiz" ekrani ochiladi)
 */
export async function createStudent(
  request: APIRequestContext,
  opts: { fullName?: string; phone?: string; groupless?: boolean } = {},
) {
  const tg = newTgId();
  const user = JSON.stringify({ id: tg, first_name: "Oquvchi" });
  const initData = signInitData({ auth_date: String(Math.floor(Date.now() / 1000)), user }, token());
  const auth = (await (await request.post(`${API}/auth/telegram`, { data: { initData } })).json()) as {
    token: string;
  };
  const headers = { authorization: `Bearer ${auth.token}` };
  if (opts.fullName) await request.post(`${API}/me/name`, { headers, data: { fullName: opts.fullName } });
  if (opts.phone) await sharePhone(request, tg, opts.phone);
  if (!opts.groupless) await joinGroup(tg);
  return { tg, headers };
}

/** Ota-ona bot orqali ulanish so'rovini yuboradi */
export async function requestParentLink(request: APIRequestContext, studentTg: number, phone: string) {
  const { code } = (await (
    await request.post(`${API}/internal/parent-code`, {
      headers: internal(),
      data: { from: { id: studentTg, first_name: "O" } },
    })
  ).json()) as { code: string };
  const parent = { id: newTgId(), first_name: "Ota" };
  const res = await request.post(`${API}/internal/parent-link`, {
    headers: internal(),
    data: { code, from: parent, contact: { phone_number: phone, user_id: parent.id } },
  });
  expect(((await res.json()) as { status: string }).status).toBe("created");
  return parent;
}

/** Ustoz o'quvchiga FREE kirish beradi (to'lovsiz to'liq kirish) */
export async function grantFree(request: APIRequestContext, admin: Record<string, string>, fullName: string) {
  const res = await request.get(`${API}/admin/students?filter=all&q=${encodeURIComponent(fullName)}`, {
    headers: admin,
  });
  const [row] = (await res.json()) as { id: string }[];
  expect(row, fullName).toBeTruthy();
  const patch = await request.patch(`${API}/admin/students/${row?.id}`, {
    headers: admin,
    data: { accessMode: "FREE" },
  });
  expect(patch.ok()).toBe(true);
}

/** R-06: telefonda pastki tabdagi qisqa nom */
const TAB_LABEL: Record<string, string> = { "Bot foydalanuvchilar": "Oʻquvchilar" };

/** Admin bo'limiga o'tish: telefonda pastki tab yoki "Yana" sahifasi, kompyuterda yon menyu (R-06) */
export async function adminNav(page: Page, label: string) {
  const bottom = page.getByRole("navigation", { name: "Pastki menyu" });
  if (await bottom.isVisible()) {
    const tab = bottom.getByRole("link", { name: TAB_LABEL[label] ?? label, exact: true });
    if (await tab.count()) return tab.click();
    await bottom.getByRole("link", { name: "Yana", exact: true }).click();
  }
  await page
    .getByRole("navigation", { name: "Boʻlimlar" })
    .getByRole("link", { name: label, exact: true })
    .click();
}

/** Bot /start s_<kod> dagidek: yordamchi taklif havolasini ishlatish (T-155) */
export async function acceptStaffInvite(
  request: APIRequestContext,
  from: { id: number; first_name: string },
  code: string,
) {
  const res = await request.post(`${API}/internal/staff-invite`, {
    headers: internal(),
    data: { from, code },
  });
  expect(res.ok()).toBe(true);
  return (await res.json()) as { status: string };
}
