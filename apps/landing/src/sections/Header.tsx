import { BotButton } from "./BotButton";
import { Logo } from "./Logo";

export function Header() {
  return (
    <header className="sticky top-0 z-10 bg-section">
      <div className="wrap flex items-center gap-3 py-3.5 md:py-[18px]">
        <a href="/" className="flex min-w-0 flex-1 items-center gap-2.5 font-bold text-brand md:text-lg">
          <Logo className="w-10 shrink-0 md:w-12" />
          <span className="truncate">Samarqand matematika</span>
        </a>
        <nav aria-label="Boʻlimlar" className="hidden items-center gap-[18px] text-sm font-semibold md:flex">
          <a href="/#ota-onalar" className="text-link">
            Ota-onalar uchun
          </a>
          <a href="/#savollar" className="text-link">
            Savollar
          </a>
        </nav>
        <BotButton
          short="Kirish"
          className="min-h-10 px-3.5 text-sm md:min-h-btn md:px-[18px] md:text-base"
        />
      </div>
    </header>
  );
}
