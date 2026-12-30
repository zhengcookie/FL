import type { AIReasoningEffort } from '@/api/admin'

// 来源：frontend/src/config/aiFeatures.ts 的 AI_ASSISTANT_MODE_KEYS（后端 feature_registry.go 注册表派生）。
export const MODE_KEY_NORMAL = 'ai_assistant_normal'
export const MODE_KEY_EXPERT = 'ai_assistant_expert'
export const AI_ASSISTANT_MODE_KEYS = [MODE_KEY_NORMAL, MODE_KEY_EXPERT] as const
// 通用助手键不进入「其他功能绑定」表格（与旧 AISettings 页过滤口径一致）。
export const AI_ASSISTANT_GENERIC_KEY = 'ai_assistant'

export const AI_CONFIGS_QUERY_KEY = ['admin', 'ai-configs'] as const
export const AI_BINDINGS_QUERY_KEY = ['admin', 'ai-feature-bindings'] as const

export const REASONING_LABELS: Record<AIReasoningEffort, string> = {
  default: '服务商默认',
  none: '关闭',
  low: '低',
  medium: '中',
  high: '高',
  max: '最高',
}

export const REASONING_OPTIONS = Object.entries(REASONING_LABELS) as Array<[AIReasoningEffort, string]>
