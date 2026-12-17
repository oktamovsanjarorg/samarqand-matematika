import { STAFF_PERMISSIONS, TRASH_ANY_PERMS, type RoleName, type StaffPermission } from "@samarqand/shared";
import {
  ChartColumn,
  Ellipsis,
  FileSpreadsheet,
  ListChecks,
  Megaphone,
  MessageCircle,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  UserRound,
  Users,
  UsersRound,
  Wallet,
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
  /** R-06: "Yana" sahifasida nom ostidagi izoh */
  sub?: string;
}

type Need = StaffPermission | readonly StaffPermission[];
const allowed = (need: Need, perms: readonly StaffPermission[]) =>
  typeof need === "string" ? perms.includes(need) : need.some((p) => perms.includes(p));

export interface NavGroup {
  /** Guruh kaliti; menyuda guruhlar orasida faqat chiziq (docs/redesign/mockups/panel-02) */
  title: string | null;
  items: NavItem[];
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

/** R-06: "Yana" sahifasi (telefonda pastki menyuning beshinchi tabi) */
export const MORE_PATH = "/more";

/**
 * R-06 (panel-01, panel-02): tepada har kungi ish, keyin tahlil va boshqaruv. "Davomat" alohida bo'lim emas:
 * Bugun va Guruhlar ichida (Sanjar qarori 2). Ota-onalar R-08 da "Ko'rib chiqish" navbatiga qo'shiladi
 */
const COMMON_GROUPS: NavGroup[] = [
  {
    title: null,
    items: [
      { to: "/", label: "Bugun", Icon: Sun },
      { to: "/groups", label: "Guruhlar", Icon: UsersRound, perm: "GROUPS" },
      // T-387: nom ustoz so'rovi bilan; pastki panelda qisqasi
      {
        to: "/students",
        label: "Bot foydalanuvchilar",
        short: "Oʻquvchilar",
        Icon: UserRound,
        perm: "STUDENTS",
      },
      { to: "/payments", label: "Toʻlovlar", Icon: Wallet, perm: "PAYMENTS" },
      { to: "/messages", label: "Xabarlar", Icon: MessageCircle, perm: "STUDENTS" },
      // R-10 gacha ikki ro'yxat: ilovadagi (tez test) va qog'ozdagi
      { to: "/tests", label: "Testlar", sub: "Ilovada", Icon: ListChecks, perm: "TESTS" },
      { to: "/offline", label: "Offline testlar", sub: "Qogʻozda", Icon: FileSpreadsheet, perm: "GROUPS" },
    ],
  },
];

/** Tahlil va boshqaruv; e'lon va sozlamalar faqat ustozda (BR-B05, T-116) */
function rest(teacher: boolean): NavGroup[] {
  return [
    {
      title: "Tahlil",
      items: [
        { to: "/stats", label: "Statistika", Icon: ChartColumn },
        ...(teacher ? [{ to: "/broadcast", label: "Eʼlon yuborish", Icon: Megaphone }] : []),
        {
          to: "/ai",
          label: "AI yordamchi",
          sub: "Buyruq berish, oʻquvchilar suhbatlari",
          Icon: Sparkles,
        },
      ],
    },
    {
      title: "Boshqaruv",
      items: [
        {
          to: "/parents",
          label: "Ota-onalar",
          sub: "Soʻrovlar va ulanishlar",
          Icon: Users,
          perm: "STUDENTS",
        },
        ...(teacher
          ? [{ to: "/settings", label: "Sozlamalar", sub: "Tarif, karta, yordamchilar", Icon: Settings }]
          : []),
        // T-099, T-260: o'chirilgan kontent, offline test va ota-ona ulanishini tiklash
        { to: "/trash", label: "Axlat qutisi", Icon: Trash2, perm: TRASH_ANY_PERMS },
      ],
    },
  ];
}

export function navGroups(role: RoleName, perms: readonly StaffPermission[]): NavGroup[] {
  const groups = [...COMMON_GROUPS, ...rest(role === "TEACHER")];
  // T-199: ustozda hamma huquq bor; yordamchida berilmagan bo'lim va bo'sh guruh ko'rinmaydi
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.perm || allowed(i.perm, perms)) }))
    .filter((g) => g.items.length > 0);
}

/** Menyuda o'z qatori yo'q sahifalar qaysi bo'limda yonadi (eski manzillar ham shu yerga tushadi) */
const OWNER: Record<string, string> = {
  "/attendance": "/groups",
  "/weekly": "/tests",
  "/mocks": "/tests",
};

const under = (pathname: string, to: string) =>
  to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);

/** Sahifa egasi bo'lgan menyu yo'li: "/attendance" → "/groups" */
export function ownerPath(pathname: string): string {
  const alias = Object.keys(OWNER).find((p) => under(pathname, p));
  return alias ? (OWNER[alias] ?? pathname) : pathname;
}

/** Menyu qatori shu sahifada yonadimi */
export const isActive = (to: string, pathname: string) => under(ownerPath(pathname), to);

/** Menyuda yo'q, lekin o'z nomi bor sahifalar (orqaga havolasi uchun) */
const EXTRA_LABELS: [string, string][] = [
  ["/attendance", "Davomat"],
  [MORE_PATH, "Yana"],
];

/** Sahifa qaysi bo'limda (T-205): "orqaga" havolasi shu nom bilan qaytaradi */
export function sectionLabel(pathname: string): string {
  const extra = EXTRA_LABELS.find(([p]) => under(pathname, p));
  if (extra) return extra[1];
  const items = navGroups("TEACHER", STAFF_PERMISSIONS).flatMap((g) => g.items);
  const hits = items.filter((i) => under(pathname, i.to));
  return hits.sort((a, b) => b.to.length - a.to.length)[0]?.label ?? "Orqaga";
}

/** R-06: pastki panelning birinchi to'rt tabi; beshinchisi doim "Yana" */
const TAB_PATHS = ["/", "/groups", "/students", "/payments"];
const MORE_ITEM: NavItem = { to: MORE_PATH, label: "Yana", Icon: Ellipsis };

/** Pastki panel: huquq bo'yicha yashirilgan tab tushib qoladi, "Yana" doim oxirida */
export function bottomItems(groups: NavGroup[]): NavItem[] {
  const items = groups.flatMap((g) => g.items);
  const tabs = TAB_PATHS.flatMap((to) => items.filter((i) => i.to === to)).map((i) =>
    i.short ? { ...i, label: i.short } : i,
  );
  return [...tabs, MORE_ITEM];
}

/** "Yana" sahifasidagi bo'limlar: pastki panelda bor tablar takrorlanmaydi */
export function moreGroups(groups: NavGroup[]): NavGroup[] {
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !TAB_PATHS.includes(i.to)) }))
    .filter((g) => g.items.length > 0);
}

/** Qaysi tab yonadi: o'z tabi bo'lmagan hamma sahifa (Xabarlar, Testlar, Sozlamalar...) "Yana" ostida */
export function activeTab(tabs: NavItem[], pathname: string): string {
  const owner = ownerPath(pathname);
  const own = under(owner, "/parents") ? "/students" : owner;
  const hit = tabs.find((t) => t.to !== MORE_PATH && under(own, t.to));
  return hit?.to ?? MORE_PATH;
}
