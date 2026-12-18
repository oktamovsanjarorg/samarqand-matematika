import { ParentHome } from "../components/parent/ParentHome";
import { Today } from "../components/today/Today";
import { useAuth } from "../store/auth";

/** Ota-onaga o'z kabineti (T-069), qolganlarga o'quvchining "Bugun" sahifasi */
export function HomePage() {
  const isParent = useAuth((s) => s.user?.role === "PARENT");
  return isParent ? <ParentHome /> : <Today />;
}
