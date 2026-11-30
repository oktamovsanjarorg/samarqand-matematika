import { STAFF_PERMISSIONS, type Me, type StaffPermission } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { loadSession } from "./session";

/** Xodimning bo'limlari (T-198). Eski sessiyada huquqlar yo'q: hammasi deb olinadi, server baribir tekshiradi */
export function permissionsOf(me?: Pick<Me, "role" | "permissions"> | null): StaffPermission[] {
  if (!me) return [];
  if (me.role === "TEACHER" || !me.permissions) return [...STAFF_PERMISSIONS];
  return me.permissions;
}

/** Huquq ustoz o'zgartirgan zahoti menyuga ham ta'sir qilsin: /me dan yangisi, kelguncha sessiyadagisi */
export function usePermissions(): StaffPermission[] {
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.get<Me>("/me"), staleTime: 60_000 });
  return permissionsOf(me.data ?? loadSession()?.user);
}

/** Belgilash: tartib STAFF_PERMISSIONS bo'yicha, takrorsiz */
export function togglePermission(
  list: StaffPermission[],
  p: StaffPermission,
  on: boolean,
): StaffPermission[] {
  return STAFF_PERMISSIONS.filter((x) => (x === p ? on : list.includes(x)));
}
