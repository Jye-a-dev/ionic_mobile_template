/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly PORT: string;
  readonly APP_URL: string;
  readonly API_BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
