/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  /** `true`: contraseñas con mayúscula, minúscula, número y símbolo (igual que PASSWORD_STRICT del backend). */
  readonly VITE_PASSWORD_STRICT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Versión de `package.json` y fecha de compilación (ver vite.config.ts). */
declare const __APP_VERSION__: string
declare const __BUILD_FECHA__: string
