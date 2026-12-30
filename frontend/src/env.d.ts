/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  /** 本地联调独立 workbench 时覆盖三个后台子域的 origin；生产留空。 */
  readonly VITE_WORKBENCH_ADMIN_URL?: string
  readonly VITE_WORKBENCH_MENTOR_URL?: string
  readonly VITE_WORKBENCH_RECRUIT_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
