import { STAFF_PERMISSIONS, type RoleName, type StaffPermission } from "@samarqand/shared";
import {
  BookOpen,
  CalendarCheck,
  ChartColumn,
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

/** Admin bo'limlari guruhlab: o'quv jarayoni, odamlar, to'lov */
export function navGroups(role: RoleName, perms: readonly StaffPermission[]): NavGroup[] {
  const groups: NavGroup[] = [
    {
      title: "Asosiy",
      items: [
        { to: "/", label: "Bosh sahifa", Icon: LayoutDashboard },
        // T-177: AI bitta bo'limda — buyruq va savol (T-156), o'quvchilar suhbatlari (T-042)
        { to: "/ai", label: "AI yordamchi", Icon: Sparkles },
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
        { to: "/students", label: "Oʻquvchilar", Icon: UserRound, perm: "STUDENTS" },
        { to: "/groups", label: "Guruhlar", Icon: UsersRound, perm: "GROUPS" },
        { to: "/parents", label: "Ota-onalar", Icon: Users, perm: "STUDENTS" },
      ],
    },
    {
      title: "Toʻlov",
      items: [{ to: "/payments", label: "Toʻlovlar", Icon: CreditCard, perm: "PAYMENTS" }],
    },
  ];
  // BR-B05: tarif va karta faqat ustozda
  if (role === "TEACHER")
    groups.push({
      title: "Sozlash",
      items: [
        { to: "/settings", label: "Sozlamalar", Icon: Settings },
        // T-116: hamma o'quvchi va ota-onaga xabar faqat ustozdan
        { to: "/broadcast", label: "Eʼlon yuborish", Icon: Megaphone },
        // T-075: yordamchilar amallarini ustoz ko'radi
        { to: "/audit", label: "Jurnal", Icon: History },
      ],
    });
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
