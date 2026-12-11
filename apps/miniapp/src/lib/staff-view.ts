import type { AuthResponse, StaffViewBody } from "@samarqand/shared";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useAuth } from "../store/auth";
import { api } from "./api";
import { lastToken, setView } from "./view";

const SESSION = new Set<unknown>(["session", "profile"]);

/** Sahifa qayta yuklanmaydi: oldingi ko'rinishning ma'lumoti xotiradan o'chadi, yangisi serverdan olinadi */
function apply(qc: QueryClient, auth: AuthResponse) {
  const old = { predicate: (q: { queryKey: readonly unknown[] }) => !SESSION.has(q.queryKey[0]) };
  const sameRole = useAuth.getState().user?.role === auth.user.role;
  setView(auth.token);
  useAuth.getState().setSession(auth.token, auth.user);
  qc.setQueryData(["session"], auth.user);
  if (auth.profile) qc.setQueryData(["profile"], auth.profile);
  if (sameRole) void qc.resetQueries(old);
  else qc.removeQueries(old);
}

/** T-351, T-373 (BR-A07): xodim boshqa ko'rinishga o'tadi yoki ota-ona ko'rinishida o'quvchi tanlaydi */
export function useSwitchView() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: StaffViewBody) => {
      // Ota-onaga qaytilganda oldin tanlangan o'quvchi ochiq turadi
      const token = body.studentId ? null : lastToken(body.view);
      return api<AuthResponse>("/auth/view", {
        method: "POST",
        body: JSON.stringify(body),
        ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
      });
    },
    onSuccess: (auth) => apply(qc, auth),
  });
}
