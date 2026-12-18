/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_DEV_INIT_DATA?: string;
  /** Admin panel manzili (T-158); standart "/admin" (bir domen) */
  readonly VITE_ADMIN_URL?: string;
  /** t1218: kesh versiyasi, vite.config.ts hisoblaydi (ma'lumot shakli o'zgarganda almashadi) */
  readonly VITE_CACHE_VERSION: string;
}
