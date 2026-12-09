/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_DEV_INIT_DATA?: string;
  /** Mini App manzili: lokal va e2e'da boshqa port; production'da shu domen ildizi */
  readonly VITE_MINIAPP_URL?: string;
}
