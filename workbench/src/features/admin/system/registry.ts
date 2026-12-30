import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'

export const adminSystemRegistry: Record<string, LazyExoticComponent<ComponentType>> = {
  ValuationConfigManage: lazy(() =>
    import('./valuation-config-page').then((m) => ({ default: m.ValuationConfigPage })),
  ),
  AISettings: lazy(() => import('./ai-settings-page').then((m) => ({ default: m.AiSettingsPage }))),
}
