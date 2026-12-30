import { createFileRoute } from '@tanstack/react-router'
import { guardRoot } from '@/app/auth-guards'
import { RootGate } from '@/app/root-gate'

export const Route = createFileRoute('/')({
  beforeLoad: guardRoot,
  component: RootGate,
})
