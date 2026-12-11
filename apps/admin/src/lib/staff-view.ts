import type { AuthResponse, StaffViewBody } from "@samarqand/shared";
import { useMutation } from "@tanstack/react-query";
import { api } from "./api";
import { notify } from "./notice";

/** Mini App shu domenning ildizida; token hash'da: server loglariga tushmaydi */
export const viewUrl = (token: string, base = import.meta.env.VITE_MINIAPP_URL ?? "/") =>
  `${base.replace(/\/$/, "")}/#view=${encodeURIComponent(token)}`;

/** T-351 (BR-A07): ilovani o'quvchi yoki ota-ona ko'rinishida ochadi; admin sessiyasi saqlanib qoladi */
export function useStaffView() {
  return useMutation({
    mutationFn: (body: StaffViewBody) => api.post<AuthResponse>("/auth/view", body),
    onSuccess: (auth) => window.location.replace(viewUrl(auth.token)),
    onError: (e) => notify({ text: e.message, tone: "danger" }),
  });
}
