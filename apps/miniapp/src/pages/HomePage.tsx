import { Greeting } from "../components/home/Greeting";
import { ParentHome } from "../components/parent/ParentHome";
import { Today } from "../components/today/Today";
import { useAuth } from "../store/auth";

/** Ota-onaga o'z kabineti (T-069), qolganlarga o'quvchining "Bugun" sahifasi */
export function HomePage() {
  const user = useAuth((s) => s.user);
  if (user?.role !== "PARENT") return <Today />;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Greeting name={user.firstName} />
      <ParentHome />
    </div>
  );
}
