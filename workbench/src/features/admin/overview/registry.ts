import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'

export const adminOverviewRegistry: Record<string, LazyExoticComponent<ComponentType>> = {
  AdminDashboard: lazy(() => import('./dashboard-page').then((m) => ({ default: m.AdminDashboardPage }))),
  Statistics: lazy(() => import('./statistics-page').then((m) => ({ default: m.StatisticsPage }))),
  AuditLogs: lazy(() => import('./audit-logs-page').then((m) => ({ default: m.AuditLogsPage }))),
  AdminInspection: lazy(() => import('./inspection-page').then((m) => ({ default: m.InspectionPage }))),
}