import { ROLE_LABELS } from "@samarqand/shared";
import { ParentProfile } from "../components/parent/ParentProfile";
import { ProgressSection } from "../components/home/progress/ProgressSection";
import { LinkList, STUDENT_LINKS } from "../components/profile/HistoryLinks";
import { NameEditor } from "../components/profile/NameEditor";
import { SchoolCard } from "../components/profile/SchoolCard";
import { useProfile, useSchool } from "../lib/me";
import { useAuth } from "../store/auth";

export function ProfilePage() {
  const user = useAuth((s) => s.user);
  const profile = useProfile();
  const school = useSchool().data;
  if (!user) return null;
  if (user.role === "PARENT") return <ParentProfile />;
  const name = profile.data?.fullName ?? [user.firstName, user.lastName].filter(Boolean).join(" ");
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Profil</h1>
      <div className="card flex items-center gap-3 border-0 bg-brand text-white">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-section text-xl font-extrabold text-brand">
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-extrabold">{name}</p>
          <p className="text-sm text-white/90">{ROLE_LABELS[user.role]}</p>
        </div>
      </div>
      {/* Xodim ko'rinishida emas: u o'quvchining ismini panelda o'zgartiradi */}
      {user.role === "STUDENT" && !user.staffView && profile.data?.fullName && (
        <NameEditor name={profile.data.fullName} />
      )}
      {school && <SchoolCard s={school} />}
      {user.role === "STUDENT" && <ProgressSection />}
      {user.role === "STUDENT" && <LinkList links={STUDENT_LINKS} label="Ustoz va obuna" />}
    </div>
  );
}
