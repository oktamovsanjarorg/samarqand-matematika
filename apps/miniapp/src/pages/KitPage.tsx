import { BottomNav, Page } from "@samarqand/ui";
import { Bot, ChartNoAxesColumn, Sun, User } from "lucide-react";
import { KitBasics } from "../components/kit/KitBasics";
import { KitControls } from "../components/kit/KitControls";
import { KitPanjara } from "../components/kit/KitPanjara";
import { KitText } from "../components/kit/KitText";

const NAV = [
  { href: "/", label: "Bugun", icon: <Sun size={22} aria-hidden /> },
  { href: "/_kit", label: "Natijalar", icon: <ChartNoAxesColumn size={22} aria-hidden />, badge: 2 },
  { href: "/tutor", label: "AI yordamchi", icon: <Bot size={22} aria-hidden /> },
  { href: "/profile", label: "Profil", icon: <User size={22} aria-hidden /> },
];

/**
 * R-01: dizayn tizimi ko'rgazmasi (`packages/ui`, docs/redesign/DESIGN.md). Kirishsiz ochiladi, API'ga murojaat yo'q.
 * Yangi komponent qo'shilsa shu yerda ham ko'rsatiladi; e2e/ui-kit.spec.ts axe bilan tekshiradi.
 */
export function KitPage() {
  return (
    <div className="flex min-h-full flex-col pt-safe-top md:mx-auto md:max-w-2xl md:px-6 md:pt-6">
      <main>
        <Page title="Dizayn tizimi" sub="packages/ui: hamma ekranlar shu boʻlaklardan">
          <KitPanjara />
          <KitControls />
          <KitBasics />
          <KitText />
        </Page>
      </main>
      <div className="sticky bottom-0">
        <BottomNav items={NAV} active="/_kit" />
      </div>
    </div>
  );
}
