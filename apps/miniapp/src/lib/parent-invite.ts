import type { ParentInvite } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../store/auth";
import { api } from "./api";

/** Ota-ona havolasi: oldindan olinadi, bosilganda kutilmaydi. Xodim ko'rinishida so'ralmaydi */
export function useParentInvite(enabled = true) {
  const staff = useAuth((s) => !!s.user?.staffView);
  return useQuery({
    queryKey: ["parent-invite"],
    queryFn: () => api<ParentInvite>("/me/parent-invite"),
    enabled: enabled && !staff,
  });
}
