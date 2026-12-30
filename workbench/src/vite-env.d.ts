/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_ADMIN_URL?: string
  readonly VITE_TUTOR_URL?: string
  readonly VITE_RECRUIT_URL?: string
  readonly VITE_TRAINING_URL?: string
  readonly VITE_AI_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
