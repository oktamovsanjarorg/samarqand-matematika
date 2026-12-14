import { STAFF_PERMISSIONS, TRASH_ANY_PERMS, type RoleName, type StaffPermission } from "@samarqand/shared";
import {
  ChartColumn,
  ClipboardCheck,
  LayoutDashboard,
  CreditCard,
  FileSpreadsheet,
  ListChecks,
  Megaphone,
  MessageCircle,
  Settings,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  /** T-199: yordamchida shu huquq (ro'yxat bo'lsa bittasi) bo'lsa ko'rinadi */
  perm?: Need;
  /** T-387: telefonning pastki panelida qisqa nom (uzun nom sig'maydi) */
  short?: string;
}

type Need = StaffPermission | readonly StaffPermission[];
const allowed = (need: Need, perms: readonly StaffPermission[]) =>
  typeof need === "string" ? perms.includes(need) : need.some((p) => perms.includes(p));

export interface NavGroup {
  /** Sarlavhasiz guruh (eng tepadagi "Bosh sahifa") */
  title: string | null;
  items: NavItem[];
  /** T-368: kam ishlatiladiganlar: yig'ilgan turadi, ichidagi sahifa ochiq bo'lsa o'zi ochiladi */
  collapsible?: boolean;
}

/** T-199: sahifa yo'li → yordamchi huquqi (bosh sahifadagi havolalar ham shunga qarab yashiriladi) */
const PATH_PERMS: [string, Need][] = [
  ["/content", "CONTENT"],
  ["/lessons", "CONTENT"],
  ["/questions", "CONTENT"],
  // T-260: axlat qutisida kontent, offline test va ota-ona ulanishi
  ["/trash", TRASH_ANY_PERMS],
  ["/weekly", "TESTS"],
  ["/mocks", "TESTS"],
  ["/tests", "TESTS"],
  ["/groups", "GROUPS"],
  ["/offline", "GROUPS"],
  ["/attendance", "GROUPS"],
  ["/students", "STUDENTS"],
  ["/parents", "STUDENTS"],
  ["/messages", "STUDENTS"],
  ["/payments", "PAYMENTS"],
  ["/ai/chats", "CHATS"],
];

/** Shu havola yordamchiga ochiqmi (huquq talab qilmaydigan sahifa doim ochiq) */
export function canOpen(to: string, perms: readonly StaffPermission[]): boolean {
  const path = to.split(/[?#]/)[0] ?? to;
  const hit = PATH_PERMS.find(([p]) => path === p || path.startsWith(`${p}/`));
  return !hit || allowed(hit[1], perms);
}

/** T-209, T-368: telefonda pastki panel: har kungi to'rt ish. AI yordamchi faqat menyuda */
const BOTTOM_PATHS = ["/", "/students", "/attendance", "/payments"];

/**
 * T-368: menyu ona tili loyihasidagidek: tepada Bosh sahifa, keyin har kungi ish, tahlil, boshqaruv; kam
 * ishlatiladiganlar "Boshqa" ichida yig'ilgan
 */
const COMMON_GROUPS: NavGroup[] = [
  { title: null, items: [{ to: "/", label: "Bosh sahifa", Icon: LayoutDashboard }] },
  {
    title: "Har kunlik ish",
    items: [
      // T-387: o'quvchilar va ota-onalar bitta ro'yxatda, ichida "O'quvchilar | Ota-onalar" almashtirgichi
      {
        to: "/students",
        label: "Bot foydalanuvchilar",
        short: "Oʻquvchilar",
        Icon: UserRound,
        perm: "STUDENTS",
      },
      // T-359: o'quvchi va ota-onalar bilan yozishma
      { to: "/messages", label: "Xabarlar", Icon: MessageCircle, perm: "STUDENTS" },
      // T-209: guruh tanlab davomat qilish uchun alohida bo'lim
      { to: "/attendance", label: "Davomat", Icon: ClipboardCheck, perm: "GROUPS" },
      { to: "/payments", label: "Toʻlovlar", Icon: CreditCard, perm: "PAYMENTS" },
      // 8-bosqich: tez test (fayl + kalit). T-213: Kontent, Haftalik va Mock menyuda yo'q (manzil bilan ochiladi)
      { to: "/tests", label: "Testlar", Icon: ListChecks, perm: "TESTS" },
      { to: "/offline", label: "Offline testlar", Icon: FileSpreadsheet, perm: "GROUPS" },
    ],
  },
  {
    title: "Tahlil",
    items: [
      // T-162: oy bo'yicha o'quv natijalari
      { to: "/stats", label: "Statistika", Icon: ChartColumn },
      // T-177: AI bitta bo'limda — buyruq va savol (T-156), o'quvchilar suhbatlari (T-042)
      { to: "/ai", label: "AI yordamchi", Icon: Sparkles },
    ],
  },
  {
    title: "Boshqaruv",
    items: [
      { to: "/groups", label: "Guruhlar", Icon: UsersRound, perm: "GROUPS" },
      // T-099, T-260: o'chirilgan kontent, offline test va ota-ona ulanishini tiklash
      { to: "/trash", label: "Axlat qutisi", Icon: Trash2, perm: TRASH_ANY_PERMS },
    ],
  },
];

/** Kam ishlatiladiganlar; e'lon va sozlamalar faqat ustozda (BR-B05, T-116) */
const more = (teacher: boolean): NavGroup => ({
  title: "Boshqa",
  collapsible: true,
  items: [
    ...(teacher ? [{ to: "/broadcast", label: "Eʼlon yuborish", Icon: Megaphone }] : []),
    { to: "/parents", label: "Ota-onalar", Icon: Users, perm: "STUDENTS" },
    ...(teacher ? [{ to: "/settings", label: "Sozlamalar", Icon: Settings }] : []),
  ],
});

export function navGroups(role: RoleName, perms: readonly StaffPermission[]): NavGroup[] {
  const groups = [...COMMON_GROUPS, more(role === "TEACHER")];
  // T-199: ustozda hamma huquq bor; yordamchida berilmagan bo'lim va bo'sh guruh ko'rinmaydi
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.perm || allowed(i.perm, perms)) }))
    .filter((g) => g.items.length > 0);
}

/** Sahifa qaysi bo'limda (T-205): "orqaga" havolasi shu nom bilan qaytaradi */
export function sectionLabel(pathname: string): string {
  const items = navGroups("TEACHER", STAFF_PERMISSIONS).flatMap((g) => g.items);
  const hits = items.filter((i) => pathname === i.to || (i.to !== "/" && pathname.startsWith(`${i.to}/`)));
  return hits.sort((a, b) => b.to.length - a.to.length)[0]?.label ?? "Orqaga";
}

/** T-209: pastki panel bo'limlari; huquq bo'yicha yashirilganlari tushib qoladi */
export function bottomItems(groups: NavGroup[]): NavItem[] {
  const items = groups.flatMap((g) => g.items);
  return BOTTOM_PATHS.flatMap((to) => items.filter((i) => i.to === to)).map((i) =>
    i.short ? { ...i, label: i.short } : i,
  );
}
