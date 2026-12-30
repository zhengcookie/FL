import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import fs from 'node:fs'

/**
 * 从模块 id 取出它属于哪个 npm 包（处理 `@scope/name` 与嵌套 node_modules）。
 * 用于「某个包属于哪个 chunk」的判断——按包名而不是路径片段匹配，
 * 免得 `/marked/` 这种规则把 `marked-katex-extension` 之外的东西也卷进来。
 */
function packageNameOf(id: string): string {
  const marker = '/node_modules/'
  const index = id.lastIndexOf(marker)
  if (index === -1) return ''
  const segments = id.slice(index + marker.length).split('/')
  const first = segments[0] ?? ''
  return first.startsWith('@') ? `${first}/${segments[1] ?? ''}` : first
}

function readPackageJson(name: string): { dependencies?: Record<string, string> } | null {
  try {
    return JSON.parse(fs.readFileSync(path.resolve(__dirname, 'node_modules', name, 'package.json'), 'utf8'))
  } catch {
    return null
  }
}

/**
 * 某个包的**独占依赖闭包**（#900）。
 *
 * 重型可选渲染 peer（mermaid / stream-diffs）必须和它们的传递依赖同进退：
 * 只要有任何一个依赖落进 vendor，而 vendor 被入口静态引用，首屏就会白白背上
 * d3 / cytoscape / shiki 这些几百 KB 的东西——「动态 import 不拖首屏」当场失效。
 * mermaid 的闭包有 100 个包（d3 / cytoscape / dagre / roughjs…），手写清单会随
 * 版本漂移腐烂，所以在构建期从 node_modules 现算。
 * `shared` 是本仓库自身的依赖（katex / marked / dayjs 已有各自分块），遇到就停：
 * 这些包由它们自己的规则归置，本闭包不再重复认领。
 */
function dependencyClosure(rootPackage: string, shared: Set<string>): Set<string> {
  const names = new Set<string>()
  const queue = Object.keys(readPackageJson(rootPackage)?.dependencies ?? {})
  while (queue.length > 0) {
    const name = queue.shift() as string
    if (names.has(name) || shared.has(name)) continue
    names.add(name)
    queue.push(...Object.keys(readPackageJson(name)?.dependencies ?? {}))
  }
  return names
}

const APP_DEPENDENCIES = new Set(
  Object.keys(
    (JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> })
      .dependencies ?? {}
  )
)

/** 按需 peer：chunk 名与包名同名（清单只有这一处，加减 peer 改这里）。 */
const LAZY_PEERS = ['katex', 'stream-diffs', 'mermaid'] as const
const LAZY_PEER_ROOTS = new Set<string>(LAZY_PEERS)

/**
 * 应用**其余依赖**的传递闭包。
 *
 * 这一步是必须的，不是保险：按需 peer 的闭包里有一批**公共库**（mermaid → lodash-es），
 * 而别的依赖也在用同一个包（element-plus → lodash-es）。若把 lodash-es 划给 mermaid
 * chunk，element-plus 的 chunk 就会**静态 import 整个 mermaid chunk**——实测首屏 +3MB，
 * 且因为 EP 在入口图里，这个边一路传染到每一个路由 chunk。
 * 所以「按需 chunk 的独占依赖」= peer 闭包 **减去** 应用其余依赖的闭包。
 */
const APP_STATIC_CLOSURE = new Set<string>(APP_DEPENDENCIES)
for (const dep of APP_DEPENDENCIES) {
  if (LAZY_PEER_ROOTS.has(dep)) continue
  for (const name of dependencyClosure(dep, new Set())) APP_STATIC_CLOSURE.add(name)
}

/** 包名 → 它所属的「按需 chunk」 */
const LAZY_PEER_CHUNKS = new Map<string, string>(LAZY_PEERS.map((name) => [name, name]))
for (const peer of LAZY_PEERS) {
  for (const name of dependencyClosure(peer, APP_STATIC_CLOSURE)) {
    if (!LAZY_PEER_CHUNKS.has(name)) LAZY_PEER_CHUNKS.set(name, peer)
  }
}

/**
 * 分块判据的**单一来源**：模块 id → chunk 名（`undefined` = 不归置，交给打包器默认分块）。
 *
 * vite 7 时代它以 `build.rollupOptions.output.manualChunks` 的身份出现；vite 8 换 rolldown 后，
 * `manualChunks` 退化成兼容垫片（只能返回一个名字，且会被「捕获 + 递归带依赖」改写），
 * 所以现在由下面的 `CHUNK_GROUPS` 把它翻译成原生 `codeSplitting.groups`（#1831）。
 */
function chunkNameOf(id: string): string | undefined {
  // CSS 模块**不按包归置**：把 .css 归进某个 chunk 会让那个 chunk 变成「必须静态加载」的
  // 依赖——实测把入口 import 的 katex.min.css 归进 katex chunk 后，545KB 的 katex JS
  // 被一起拖进首屏（Route chunk 还会跟着继承）。样式交给 vite 默认的 CSS 分组。
  if (id.endsWith('.css')) return undefined
  // vite 的 preload helper（虚拟模块，动态 import 注入 CSS 用）若不显式归置，
  // 会被自然聚进 markdown-stream 大 chunk，导致 entry 静态依赖整个 924KB（#748 P0-1）
  if (id.includes('vite/preload-helper')) return 'vendor'
  if (!id.includes('node_modules')) return undefined
  if (id.includes('/element-plus/') || id.includes('@element-plus/')) return 'element-plus'
  if (id.includes('/echarts/') || id.includes('/zrender/')) return 'echarts'
  if (id.includes('/marked') || id.includes('highlight.js')) return 'markdown'
  // 重型可选渲染 peer（#900）：连同各自独占依赖闭包单独成 chunk。
  // 它们只在「页面上真的出现公式 / 图表 / 增强代码块」时才该被下载，
  // 因此绝不能落进下面那个 vendor 兜底（vendor 被入口静态引用，会拖进首屏）。
  const lazyPeerChunk = LAZY_PEER_CHUNKS.get(packageNameOf(id))
  if (lazyPeerChunk) return lazyPeerChunk
  if (id.includes('markstream-vue') || id.includes('markstream-core') || id.includes('stream-markdown-parser')) return 'markdown-stream'
  // 图标形变（ADR-0079）：只在 UiIcon 的 morph 分支里被**动态** import。必须单独成 chunk ——
  // 落进 vendor 就等于首屏背上整套形变运行时（vendor 被入口静态引用，实测 +10KB gzip）。
  if (id.includes('/morphicons/')) return 'morphicons'
  if (id.includes('/dayjs/')) return 'dayjs'
  if (id.includes('/vuedraggable/') || id.includes('/sortablejs/')) return 'draggable'
  if (id.includes('/vue') || id.includes('/pinia') || id.includes('/axios') || id.includes('/@vue/')) {
    return 'vue-vendor'
  }
  return 'vendor'
}

/** chunk 名的声明顺序 = 判定顺序（各组的 test 互斥，顺序只影响可读性）。 */
const CHUNK_NAMES: string[] = [
  'element-plus',
  'echarts',
  'markdown',
  ...LAZY_PEERS,
  'markdown-stream',
  'morphicons',
  'dayjs',
  'draggable',
  'vue-vendor',
  'vendor'
]

/**
 * rolldown 原生分组表（#1831）。一个 chunk 名一个组，`test` 就是 `chunkNameOf` 的那个名字 ——
 * 判据仍只有一处。
 *
 * `includeDependenciesRecursively: false` 是必须的：rolldown 默认会把「被捕获模块的依赖」
 * 递归带进同一组，实测把 element-plus 依赖的 lodash-es（214 个模块）整包拖进 element-plus、
 * 把 vue 运行时也拽过去，同时把 preload helper 塞进 markdown-stream（首屏 +708KB）。
 * 本仓的「独占依赖闭包」是 `dependencyClosure()` 在构建期现算的，比递归捕获精确。
 */
const CHUNK_GROUPS = CHUNK_NAMES.map((name) => ({
  name,
  test: (id: string) => chunkNameOf(id) === name
}))

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss()
  ],
  test: {
    environment: 'happy-dom',
    globals: true,
    // 并发下重挂载用例（CourseCatalog：整页 + el-table 全渲染）会被 CPU 争抢拖到
    // 5s 默认超时之外（单跑每例 <1.1s）。epLite 降低了 import 争抢但未根除，
    // 给裕量到 15s（#772：单跑健康 + 全量并发偶发超时的折中兜底）
    testTimeout: 15_000,
    // Node 25+ localStorage 遮蔽兜底（见 vitest.setup.ts）；Node ≤24 环境实现正常时零影响
    setupFiles: ['./vitest.setup.ts'],
    /*
     * 覆盖率（#768）：只做度量不做治理 —— 不设 thresholds、不挂 CI 门禁。
     * npx vitest run --coverage 产出 text + html 报告（coverage/ 目录）。
     * include 只算业务代码；测试文件与测试基建不进分母。
     * 用 istanbul 而非 v8 provider：v8 的 coverageFilesDirectory 在收尾时要
     * rmSync 约 5000 个中间文件，会触发本机 safe-delete 的批量删除保护。
     */
    coverage: {
      provider: 'istanbul',
      // all: 未被任何测试加载的文件也计 0% 入报告 —— 否则 baseline 会系统性偏乐观
      all: true,
      reporter: ['text', 'html'],
      reportsDirectory: 'coverage',
      // 本机 safe-delete 会拦截对 coverage/ 的一切 rmSync（回收站积压导致任何
      // 批量删除都触发 bulk guard）—— 关掉运行前清目录，报告文件覆盖写
      cleanOnRerun: false,
      include: ['src/**'],
      exclude: ['src/**/*.spec.ts', 'src/**/__tests__/**', 'src/test/**', 'src/main.ts']
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src')
    }
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: true,
    // WSL /mnt/d（drvfs）下 inotify 不可靠，轮询监听保证 HMR 生效
    watch: {
      usePolling: true,
      interval: 200
    },
    proxy: {
      // 后端容器宿主端口 18080（8080 落在 Windows Hyper-V 排除端口段 8025-8124 内，见 backend/docker-compose.yml 注释）
      '/api': {
        target: 'http://127.0.0.1:18080',
        changeOrigin: true,
        timeout: 60000,
        proxyTimeout: 60000,
        ws: false
      },
      '/static': {
        target: 'http://127.0.0.1:18080',
        changeOrigin: true,
        timeout: 60000,
        proxyTimeout: 60000
      }
    }
  },
  build: {
    // 关闭 modulePreload：vite 的 __vitePreload helper 会被 manualChunks 归入
    // markdown-stream 大 chunk，导致 entry 静态依赖整个 924KB（#748 性能评估 P0-1）。
    // 关闭后动态 import 裸加载，原生 module 图仍并行发现依赖；preload 提示的损失可接受。
    modulePreload: false,
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: CHUNK_GROUPS
        }
      }
    }
  }
})
