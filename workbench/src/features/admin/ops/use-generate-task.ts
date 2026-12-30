import { useCallback, useEffect, useRef, useState } from 'react'
import { adminApi } from '@/api/admin'
import { apiErrorMessage } from '@/api/client'
import type { GenTaskStatus } from '@/api/generated/admin'

export const GENERATE_POLL_INTERVAL_MS = 3000
export const GENERATE_POLL_TIMEOUT_MS = 10 * 60 * 1000
export const GENERATE_TIMEOUT_MESSAGE = '任务轮询超时（已等待超过 10 分钟），可重试查询任务状态。'
const MAX_POLL_ATTEMPTS = Math.ceil(GENERATE_POLL_TIMEOUT_MS / GENERATE_POLL_INTERVAL_MS)

export type GenerateTaskPhase = 'idle' | 'pending' | 'processing' | 'completed' | 'failed' | 'timeout' | 'error'

/** 内容生成任务轮询：3 秒一拍，超过 10 分钟判超时，查询失败可重试（不重新创建任务）。 */
export function useGenerateTask() {
  const [taskId, setTaskId] = useState<string | null>(null)
  const [runId, setRunId] = useState(0)
  const [task, setTask] = useState<GenTaskStatus | null>(null)
  const [phase, setPhase] = useState<GenerateTaskPhase>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const startedAtRef = useRef(0)

  const start = useCallback((id: string) => {
    startedAtRef.current = Date.now()
    setTaskId(id)
    setTask({ task_id: id, status: 'pending', total: 0, completed: 0, results: null })
    setPhase('pending')
    setErrorMessage(null)
    setRunId((value) => value + 1)
  }, [])

  const retry = useCallback(() => {
    if (!taskId) return
    startedAtRef.current = Date.now()
    setPhase((current) => (current === 'error' || current === 'timeout' ? 'pending' : current))
    setErrorMessage(null)
    setRunId((value) => value + 1)
  }, [taskId])

  const reset = useCallback(() => {
    setTaskId(null)
    setTask(null)
    setPhase('idle')
    setErrorMessage(null)
    setRunId((value) => value + 1)
  }, [])

  useEffect(() => {
    if (!taskId || runId === 0) return
    let cancelled = false
    let inFlight = false
    let attempts = 0

    async function poll() {
      if (cancelled || inFlight) return
      attempts += 1
      if (attempts > MAX_POLL_ATTEMPTS || Date.now() - startedAtRef.current >= GENERATE_POLL_TIMEOUT_MS) {
        cancelled = true
        clearInterval(timer)
        setPhase('timeout')
        setErrorMessage(GENERATE_TIMEOUT_MESSAGE)
        return
      }
      inFlight = true
      try {
        const next = await adminApi.getGenerateStatus(taskId as string)
        if (cancelled) return
        setTask(next)
        if (next.status === 'completed' || next.status === 'failed') {
          cancelled = true
          clearInterval(timer)
          setPhase(next.status)
          return
        }
        setPhase(next.status === 'pending' ? 'pending' : 'processing')
      } catch (error) {
        if (cancelled) return
        cancelled = true
        clearInterval(timer)
        setPhase('error')
        setErrorMessage(apiErrorMessage(error, '任务状态查询失败'))
      } finally {
        inFlight = false
      }
    }

    const timer = setInterval(() => { void poll() }, GENERATE_POLL_INTERVAL_MS)
    void poll()
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [taskId, runId])

  const isRunning = phase === 'pending' || phase === 'processing'

  return { task, phase, errorMessage, taskId, isRunning, start, retry, reset }
}
