import { STAFF_PERMISSIONS, type RoleName, type StaffPermission } from "@samarqand/shared";
import {
  BookOpen,
  CalendarCheck,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  CreditCard,
  FileSpreadsheet,
  History,
  Megaphone,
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
  /** T-199: yordamchida shu huquq bo'lsa ko'rinadi */
  perm?: StaffPermission;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

/** T-199: sahifa yo'li → yordamchi huquqi (bosh sahifadagi havolalar ham shunga qarab yashiriladi) */
const PATH_PERMS: [string, StaffPermission][] = [
  ["/content", "CONTENT"],
  ["/lessons", "CONTENT"],
  ["/questions", "CONTENT"],
  ["/trash", "CONTENT"],
  ["/weekly", "TESTS"],
  ["/mocks", "TESTS"],
  ["/groups", "GROUPS"],
  ["/offline", "GROUPS"],
  ["/attendance", "GROUPS"],
  ["/students", "STUDENTS"],
  ["/parents", "STUDENTS"],
  ["/payments", "PAYMENTS"],
  ["/ai/chats", "CHATS"],
];

/** Shu havola yordamchiga ochiqmi (huquq talab qilmaydigan sahifa doim ochiq) */
export function canOpen(to: string, perms: readonly StaffPermission[]): boolean {
  const path = to.split(/[?#]/)[0] ?? to;
  const hit = PATH_PERMS.find(([p]) => path === p || path.startsWith(`${p}/`));
  return !hit || perms.includes(hit[1]);
}

/** T-209: telefonda pastki panelda turadigan bo'limlar (menyuning boshidagi tartibda) */
const BOTTOM_PATHS = ["/", "/students", "/attendance", "/payments", "/ai"];

/** Admin bo'limlari guruhlab: boshida har kungi ish (T-209), keyin tahlil, o'quv jarayoni, odamlar */
const COMMON_GROUPS: NavGroup[] = [
  {
    title: "Asosiy",
    items: [
      { to: "/", label: "Bosh sahifa", Icon: LayoutDashboard },
      { to: "/students", label: "Oʻquvchilar", Icon: UserRound, perm: "STUDENTS" },
      // T-209: guruh tanlab davomat qilish uchun alohida bo'lim
      { to: "/attendance", label: "Davomat", Icon: ClipboardCheck, perm: "GROUPS" },
      { to: "/payments", label: "Toʻlovlar", Icon: CreditCard, perm: "PAYMENTS" },
      // T-177: AI bitta bo'limda — buyruq va savol (T-156), o'quvchilar suhbatlari (T-042)
      { to: "/ai", label: "AI yordamchi", Icon: Sparkles },
    ],
  },
  {
    title: "Tahlil",
    items: [
      // T-162: oy bo'yicha o'quv natijalari
      { to: "/stats", label: "Statistika", Icon: ChartColumn },
    ],
  },
  {
    title: "Oʻquv jarayoni",
    items: [
      { to: "/content", label: "Kontent", Icon: BookOpen, perm: "CONTENT" },
      { to: "/weekly", label: "Haftalik", Icon: CalendarCheck, perm: "TESTS" },
      { to: "/mocks", label: "Mock", Icon: ClipboardList, perm: "TESTS" },
      { to: "/offline", label: "Offline", Icon: FileSpreadsheet, perm: "GROUPS" },
      // T-099: o'chirilgan kontentni tiklash
      { to: "/trash", label: "Axlat qutisi", Icon: Trash2, perm: "CONTENT" },
    ],
  },
  {
    title: "Odamlar",
    items: [
      { to: "/groups", label: "Guruhlar", Icon: UsersRound, perm: "GROUPS" },
      { to: "/parents", label: "Ota-onalar", Icon: Users, perm: "STUDENTS" },
    ],
  },
];

/** BR-B05: tarif va karta faqat ustozda */
const TEACHER_GROUP: NavGroup = {
  title: "Sozlash",
  items: [
    { to: "/settings", label: "Sozlamalar", Icon: Settings },
    // T-116: hamma o'quvchi va ota-onaga xabar faqat ustozdan
    { to: "/broadcast", label: "Eʼlon yuborish", Icon: Megaphone },
    // T-075: yordamchilar amallarini ustoz ko'radi
    { to: "/audit", label: "Jurnal", Icon: History },
  ],
};

export function navGroups(role: RoleName, perms: readonly StaffPermission[]): NavGroup[] {
  const groups = role === "TEACHER" ? [...COMMON_GROUPS, TEACHER_GROUP] : COMMON_GROUPS;
  // T-199: ustozda hamma huquq bor; yordamchida berilmagan bo'lim va bo'sh guruh ko'rinmaydi
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.perm || perms.includes(i.perm)) }))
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
  return BOTTOM_PATHS.flatMap((to) => items.filter((i) => i.to === to));
}
