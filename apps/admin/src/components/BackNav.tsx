import { ArrowLeft } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

/** Havola bosilgan sahifa: "orqaga" shu yerga qaytaradi (T-205) */
export interface BackState {
  back?: { to: string; label: string };
}

const HereLabel = createContext<string | null>(null);

/** Sahifa o'z nomini beradi: ichidagi o'quvchi/guruh havolalaridan "orqaga" shu nom bilan qaytadi */
export function BackFrom({ label, children }: { label: string; children: ReactNode }) {
  return <HereLabel.Provider value={label}>{children}</HereLabel.Provider>;
}

/** Joriy sahifa holati: boshqa sahifadan "orqaga" bosilganda kelib tushadigan joy */
export function useBackState(): BackState {
  const loc = useLocation();
  const label = useContext(HereLabel) ?? "Orqaga";
  return { back: { to: `${loc.pathname}${loc.search}`, label } };
}

/** Kelgan joyga qaytish; sahifa to'g'ridan-to'g'ri ochilgan bo'lsa ota bo'limga */
export function BackLink({ to, label }: { to: string; label: string }) {
  const back = (useLocation().state as BackState | null)?.back;
  return (
    <Link
      to={back?.to ?? to}
      className="flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-link"
      data-testid="back-link"
    >
      <ArrowLeft size={16} /> {back?.label ?? label}
    </Link>
  );
}

interface EntityLinkProps {
  id: string;
  children: ReactNode;
  className?: string;
}

const LINK = "font-semibold text-link hover:underline";

/** O'quvchi kartasiga havola; kartadagi "orqaga" shu sahifaga qaytaradi */
export function StudentLink({ id, children, className = LINK }: EntityLinkProps) {
  return (
    <Link to={`/students/${id}`} state={useBackState()} className={className}>
      {children}
    </Link>
  );
}

/** Guruh sahifasiga havola; guruhdagi "orqaga" shu sahifaga qaytaradi */
export function GroupLink({ id, children, className = LINK }: EntityLinkProps) {
  return (
    <Link to={`/groups/${id}`} state={useBackState()} className={className}>
      {children}
    </Link>
  );
}
