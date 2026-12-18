import { ParentProfile } from "../components/parent/ParentProfile";
import { Achievements } from "../components/profile/Achievements";
import { Family } from "../components/profile/Family";
import { ProfileHead } from "../components/profile/ProfileHead";
import { ProfileLinks } from "../components/profile/ProfileLinks";
import { useProfile, useSchool } from "../lib/me";
import { useAuth } from "../store/auth";

/** O'quvchi profili (R-04, ilova-12) */
function StudentProfilePage({ id, fallback }: { id: string; fallback: string }) {
  const fullName = useProfile().data?.fullName;
  const school = useSchool().data;
  const staff = useAuth((s) => !!s.user?.staffView);
  const group = school && (school.group?.name ?? "Guruhga biriktirilmagan");
  return (
    <div className="-mx-4 -mt-4 flex flex-col gap-2.5 pb-3.5 md:mx-auto md:max-w-xl">
      {/* Xodim ko'rinishida ism panelda o'zgartiriladi */}
      <ProfileHead
        id={id}
        name={fullName ?? fallback}
        sub={group ?? undefined}
        editable={staff ? undefined : (fullName ?? undefined)}
      />
      <ProfileLinks school={school} />
      {school && <Family parents={school.parents} />}
      <Achievements />
    </div>
  );
}

export function ProfilePage() {
  const user = useAuth((s) => s.user);
  if (!user) return null;
  if (user.role === "PARENT") return <ParentProfile />;
  const fallback = [user.firstName, user.lastName].filter(Boolean).join(" ");
  return <StudentProfilePage id={user.id} fallback={fallback} />;
}
