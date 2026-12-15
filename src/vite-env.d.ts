/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** Read-only key of the public demo. Public: it ends up in the bundle. */
  readonly VITE_DEMO_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
