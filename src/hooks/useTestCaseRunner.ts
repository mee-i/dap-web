import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  ExecutionEngine,
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from '../worker/types'
import type { TestCase } from '../components/FileTabBar'

export type TestCaseRunStatus =
  | 'idle'
  | 'running'
  | 'passed'
  | 'failed'
  | 'ran'
  | 'error'
  | 'eof'
  | 'timeout'

export interface TestCaseResult {
  status: TestCaseRunStatus
  actualOutput: string
  errorMessage?: string
  durationMs?: number
  stepCount?: number
}

const PER_CASE_TIMEOUT_MS = 5000

function normalizeOutput(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trim()
}

export function useTestCaseRunner() {
  const workerRef = useRef<Worker | null>(null)
  const workerReadyRef = useRef(false)
  const readyPromiseRef = useRef<Promise<Worker> | null>(null)
  const runTokenRef = useRef(0)

  const [results, setResults] = useState<Record<string, TestCaseResult>>({})
  const [isRunning, setIsRunning] = useState(false)

  const terminateWorker = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate()
      workerRef.current = null
    }
    workerReadyRef.current = false
    readyPromiseRef.current = null
  }, [])

  const ensureWorker = useCallback((): Promise<Worker> => {
    if (workerRef.current && workerReadyRef.current) {
      return Promise.resolve(workerRef.current)
    }
    if (readyPromiseRef.current) {
      return readyPromiseRef.current
    }

    const promise = new Promise<Worker>((resolve, reject) => {
      const worker = new Worker(new URL('../worker/dap.worker.ts', import.meta.url), {
        type: 'module',
      })
      workerRef.current = worker

      const onInitMsg = (event: MessageEvent<WorkerOutboundMessage>) => {
        const msg = event.data
        if (msg.type === 'ready') {
          worker.removeEventListener('message', onInitMsg)
          workerReadyRef.current = true
          resolve(worker)
        } else if (msg.type === 'init_error') {
          worker.removeEventListener('message', onInitMsg)
          terminateWorker()
          reject(new Error(msg.error))
        }
      }

      worker.addEventListener('message', onInitMsg)
      worker.onerror = (err) => {
        terminateWorker()
        reject(new Error(err.message || 'Test runner worker crashed'))
      }

      const basePath = import.meta.env.BASE_URL.endsWith('/')
        ? import.meta.env.BASE_URL
        : `${import.meta.env.BASE_URL}/`
      const baseUrl = new URL(basePath, window.location.origin).href
      worker.postMessage({ type: 'init', baseUrl } satisfies WorkerInboundMessage)
    })

    readyPromiseRef.current = promise
    return promise
  }, [terminateWorker])

  useEffect(() => {
    return () => terminateWorker()
  }, [terminateWorker])

  const executeOneCase = useCallback(
    async (
      source: string,
      fileName: string,
      engine: ExecutionEngine,
      tc: TestCase,
      token: number,
    ): Promise<TestCaseResult> => {
      let worker: Worker
      try {
        worker = await ensureWorker()
      } catch (err) {
        return {
          status: 'error',
          actualOutput: '',
          errorMessage: err instanceof Error ? err.message : String(err),
        }
      }

      if (runTokenRef.current !== token) {
        return { status: 'idle', actualOutput: '' }
      }

      return new Promise<TestCaseResult>((resolve) => {
        let stdout = ''
        let settled = false

        const finish = (res: TestCaseResult, shouldRestartWorker = false) => {
          if (settled) return
          settled = true
          window.clearTimeout(timeoutId)
          worker.removeEventListener('message', onMsg)
          if (shouldRestartWorker) {
            terminateWorker()
          }
          resolve(res)
        }

        const timeoutId = window.setTimeout(() => {
          finish(
            {
              status: 'timeout',
              actualOutput: stdout,
              errorMessage: `Timeout (> ${PER_CASE_TIMEOUT_MS / 1000}s)`,
            },
            true,
          )
        }, PER_CASE_TIMEOUT_MS)

        const onMsg = (event: MessageEvent<WorkerOutboundMessage>) => {
          if (runTokenRef.current !== token) {
            finish({ status: 'idle', actualOutput: stdout }, true)
            return
          }
          const msg = event.data
          switch (msg.type) {
            case 'stdout':
              stdout += msg.text
              break

            case 'input_request':
              // Stdin queue ran out before program finished — stop immediately & report EOF
              worker.postMessage({ type: 'debug_cmd', cmd: 'stop' } satisfies WorkerInboundMessage)
              finish(
                {
                  status: 'eof',
                  actualOutput: stdout,
                  errorMessage: 'EOF',
                },
                true,
              )
              break

            case 'finished': {
              const hasExpected = tc.expectedOutput.trim().length > 0
              if (!hasExpected) {
                finish({
                  status: 'ran',
                  actualOutput: stdout,
                  durationMs: msg.durationMs,
                  stepCount: msg.stepCount,
                })
              } else {
                const matched = normalizeOutput(stdout) === normalizeOutput(tc.expectedOutput)
                finish({
                  status: matched ? 'passed' : 'failed',
                  actualOutput: stdout,
                  durationMs: msg.durationMs,
                  stepCount: msg.stepCount,
                })
              }
              break
            }

            case 'stopped':
              finish({
                status: 'error',
                actualOutput: stdout,
                errorMessage: 'Stopped',
                durationMs: msg.durationMs,
                stepCount: msg.stepCount,
              })
              break

            case 'error':
              finish({
                status: 'error',
                actualOutput: stdout,
                errorMessage: msg.error.formatted || `${msg.error.name}: ${msg.error.message}`,
                durationMs: msg.durationMs,
                stepCount: msg.stepCount,
              })
              break
          }
        }

        worker.addEventListener('message', onMsg)

        const stdinQueue =
          tc.input.trim().length > 0 ? tc.input.replace(/\r\n/g, '\n').split('\n') : []

        worker.postMessage({
          type: 'start_session',
          source,
          fileName,
          config: {
            engine,
            mode: 'run',
            breakpoints: [],
            stdinQueue,
            maxSteps: 500000,
          },
        } satisfies WorkerInboundMessage)
      })
    },
    [ensureWorker, terminateWorker],
  )

  const runCases = useCallback(
    async (
      source: string,
      fileName: string,
      engine: ExecutionEngine,
      cases: TestCase[],
    ) => {
      if (cases.length === 0 || source.trim().length === 0) return
      const token = ++runTokenRef.current
      setIsRunning(true)

      // Mark targeted cases as running
      setResults((prev) => {
        const next = { ...prev }
        for (const tc of cases) {
          next[tc.id] = { status: 'running', actualOutput: '' }
        }
        return next
      })

      try {
        for (const tc of cases) {
          if (runTokenRef.current !== token) break
          const res = await executeOneCase(source, fileName, engine, tc, token)
          if (runTokenRef.current !== token) break
          setResults((prev) => ({ ...prev, [tc.id]: res }))
        }
      } finally {
        if (runTokenRef.current === token) {
          setIsRunning(false)
        }
      }
    },
    [executeOneCase],
  )

  const stopAll = useCallback(() => {
    runTokenRef.current++
    terminateWorker()
    setIsRunning(false)
    setResults((prev) => {
      const next = { ...prev }
      for (const [id, r] of Object.entries(next)) {
        if (r.status === 'running') {
          next[id] = { status: 'idle', actualOutput: '' }
        }
      }
      return next
    })
  }, [terminateWorker])

  const clearResults = useCallback(() => {
    setResults({})
  }, [])

  return {
    results,
    isRunning,
    runCases,
    stopAll,
    clearResults,
  }
}
