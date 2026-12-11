import { useState } from 'react'
import {
  Plus,
  Play,
  Square,
  Trash2,
  Copy,
  Bug,
  Terminal,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Loader2,
  FlaskConical,
} from 'lucide-react'
import type { TranslationDict } from '../i18n'
import type { TestCase } from './FileTabBar'
import type { TestCaseResult } from '../hooks/useTestCaseRunner'

interface TestCasesPanelProps {
  t: TranslationDict
  hasCode: boolean
  wasmReady: boolean
  testCases: TestCase[]
  results: Record<string, TestCaseResult>
  isRunning: boolean
  onAddCase: () => void
  onUpdateCase: (id: string, patch: Partial<Omit<TestCase, 'id'>>) => void
  onDuplicateCase: (id: string) => void
  onDeleteCase: (id: string) => void
  onRunAll: () => void
  onRunSingle: (tc: TestCase) => void
  onStopAll: () => void
  onRunInConsole: (tc: TestCase) => void
  onDebugWithCase: (tc: TestCase) => void
}

export function TestCasesPanel({
  t,
  hasCode,
  wasmReady,
  testCases,
  results,
  isRunning,
  onAddCase,
  onUpdateCase,
  onDuplicateCase,
  onDeleteCase,
  onRunAll,
  onRunSingle,
  onStopAll,
  onRunInConsole,
  onDebugWithCase,
}: TestCasesPanelProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  // Summary counters
  let passedCount = 0
  let failedCount = 0
  let ranCount = 0
  for (const tc of testCases) {
    const r = results[tc.id]
    if (!r || r.status === 'idle' || r.status === 'running') continue
    if (r.status === 'passed') passedCount++
    else if (r.status === 'ran') ranCount++
    else failedCount++
  }
  const evaluatedCount = passedCount + failedCount + ranCount

  const renderStatusBadge = (res?: TestCaseResult) => {
    if (!res || res.status === 'idle') return null
    switch (res.status) {
      case 'running':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-[#635BFF]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#635BFF] dark:bg-[#635BFF]/25 dark:text-[#80E9FF]">
            <Loader2 className="h-3 w-3 animate-spin" />
            {t.tcStatusRunning}
          </span>
        )
      case 'passed':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-[#0E9F6E]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0E6245] dark:bg-[#0E9F6E]/25 dark:text-[#3ECF8E]">
            <CheckCircle2 className="h-3 w-3" />
            {t.tcStatusPass}
          </span>
        )
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-[#DF1B41]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#C21437] dark:bg-[#DF1B41]/25 dark:text-[#FF8DA1]">
            <XCircle className="h-3 w-3" />
            {t.tcStatusFail}
          </span>
        )
      case 'ran':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-[#0073E6]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0073E6] dark:bg-[#80E9FF]/20 dark:text-[#80E9FF]">
            <CheckCircle2 className="h-3 w-3" />
            {t.tcStatusRan}
          </span>
        )
      case 'eof':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-[#D97706]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B45309] dark:bg-[#D97706]/25 dark:text-[#FCD34D]">
            <AlertTriangle className="h-3 w-3" />
            {t.tcStatusEof}
          </span>
        )
      case 'timeout':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-[#D97706]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B45309] dark:bg-[#D97706]/25 dark:text-[#FCD34D]">
            <Clock className="h-3 w-3" />
            {t.tcStatusTimeout}
          </span>
        )
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-[#DF1B41]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#C21437] dark:bg-[#DF1B41]/25 dark:text-[#FF8DA1]">
            <XCircle className="h-3 w-3" />
            {t.tcStatusError}
          </span>
        )
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E8EE] bg-[#F6F9FC] px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#06182C]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onAddCase}
            className="stripe-btn-secondary inline-flex h-7 items-center gap-1 rounded px-2 text-[11px] font-medium"
          >
            <Plus className="h-3.5 w-3.5 text-[#635BFF] dark:text-[#80E9FF]" />
            <span>{t.tcAdd}</span>
          </button>

          {evaluatedCount > 0 && (
            <span className="font-mono text-[11px] tabular-nums text-[#425466] dark:text-[#ADBDCC]">
              {t.tcSummary(passedCount, ranCount, failedCount, testCases.length)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isRunning ? (
            <button
              type="button"
              onClick={onStopAll}
              className="inline-flex h-7 items-center gap-1 rounded bg-[#DF1B41] px-2.5 text-[11px] font-medium text-white transition hover:bg-[#C21437]"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>{t.stop}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRunAll}
              disabled={!wasmReady || !hasCode || testCases.length === 0}
              className="inline-flex h-7 items-center gap-1 rounded bg-[#635BFF] px-2.5 text-[11px] font-medium text-white transition hover:bg-[#5349F0] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>{t.tcRunAll}</span>
            </button>
          )}
        </div>
      </div>

      {/* Test Cases List */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        {testCases.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <FlaskConical className="h-7 w-7 text-[#697386] opacity-50 dark:text-[#7C93AB]" />
            <p className="max-w-xs text-xs text-[#697386] dark:text-[#7C93AB]">{t.tcEmpty}</p>
            <button
              type="button"
              onClick={onAddCase}
              className="inline-flex items-center gap-1.5 rounded bg-[#635BFF] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#5349F0]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.tcAdd}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {testCases.map((tc, index) => {
              const res = results[tc.id]
              const isCollapsed = Boolean(collapsed[tc.id])

              return (
                <div
                  key={tc.id}
                  className="overflow-hidden rounded-md border border-[#E3E8EE] bg-white dark:border-white/10 dark:bg-[#06182C]"
                >
                  {/* Case Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E8EE]/80 bg-[#F6F9FC] px-2.5 py-1.5 dark:border-white/10 dark:bg-[#0D2B4A]/60">
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleCollapse(tc.id)}
                        className="rounded p-0.5 text-[#697386] hover:bg-[#E3E8EE]/60 dark:text-[#7C93AB] dark:hover:bg-white/10"
                        aria-label="Toggle"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <span className="font-mono text-[10px] text-[#697386] dark:text-[#7C93AB]">
                        #{index + 1}
                      </span>

                      <input
                        type="text"
                        value={tc.name}
                        onChange={(e) => onUpdateCase(tc.id, { name: e.target.value })}
                        placeholder={`Test Case ${index + 1}`}
                        className="min-w-[80px] flex-1 rounded bg-transparent px-1 py-0.5 text-[16px] font-semibold text-[#0A2540] outline-none focus:bg-white focus:ring-1 focus:ring-[#635BFF] sm:text-xs dark:text-white dark:focus:bg-[#06182C]"
                      />

                      {renderStatusBadge(res)}

                      {res?.durationMs !== undefined && res.status !== 'running' && (
                        <span className="hidden font-mono text-[10px] tabular-nums text-[#697386] sm:inline dark:text-[#7C93AB]">
                          {res.durationMs.toFixed(1)}ms
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onRunSingle(tc)}
                        disabled={!wasmReady || !hasCode || isRunning}
                        title={t.tcRunSingle}
                        className="inline-flex h-6 items-center gap-1 rounded bg-[#635BFF]/10 px-2 text-[11px] font-medium text-[#635BFF] transition hover:bg-[#635BFF] hover:text-white disabled:opacity-40 dark:bg-[#635BFF]/25 dark:text-[#80E9FF] dark:hover:bg-[#635BFF] dark:hover:text-white"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span className="hidden sm:inline">{t.run}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRunInConsole(tc)}
                        disabled={!wasmReady || !hasCode}
                        title={t.tcRunInConsole}
                        className="rounded p-1 text-[#425466] transition hover:bg-[#E3E8EE]/70 hover:text-[#0A2540] disabled:opacity-40 dark:text-[#ADBDCC] dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <Terminal className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDebugWithCase(tc)}
                        disabled={!wasmReady || !hasCode}
                        title={t.tcDebugWithCase}
                        className="rounded p-1 text-[#425466] transition hover:bg-[#E3E8EE]/70 hover:text-[#635BFF] disabled:opacity-40 dark:text-[#ADBDCC] dark:hover:bg-white/10 dark:hover:text-[#80E9FF]"
                      >
                        <Bug className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDuplicateCase(tc.id)}
                        title={t.tcDuplicate}
                        className="rounded p-1 text-[#697386] transition hover:bg-[#E3E8EE]/70 hover:text-[#0A2540] dark:text-[#7C93AB] dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteCase(tc.id)}
                        title={t.tcDelete}
                        className="rounded p-1 text-[#697386] transition hover:bg-[#DF1B41]/10 hover:text-[#DF1B41] dark:text-[#7C93AB]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Case Body */}
                  {!isCollapsed && (
                    <div className="space-y-2.5 p-2.5">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#697386] dark:text-[#7C93AB]">
                            {t.tcInputLabel}
                          </label>
                          <textarea
                            value={tc.input}
                            onChange={(e) => onUpdateCase(tc.id, { input: e.target.value })}
                            rows={3}
                            placeholder={t.tcInputPlaceholder}
                            className="w-full resize-y rounded border border-[#E3E8EE] bg-[#F6F9FC] p-2 font-mono text-[16px] text-[#0A2540] outline-none focus:border-[#635BFF] sm:text-xs dark:border-white/15 dark:bg-[#0A2540] dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#697386] dark:text-[#7C93AB]">
                            {t.tcExpectedLabel}
                          </label>
                          <textarea
                            value={tc.expectedOutput}
                            onChange={(e) => onUpdateCase(tc.id, { expectedOutput: e.target.value })}
                            rows={3}
                            placeholder={t.tcExpectedPlaceholder}
                            className="w-full resize-y rounded border border-[#E3E8EE] bg-[#F6F9FC] p-2 font-mono text-[16px] text-[#0A2540] outline-none focus:border-[#635BFF] sm:text-xs dark:border-white/15 dark:bg-[#0A2540] dark:text-white"
                          />
                        </div>
                      </div>

                      {/* Execution Output & Diff */}
                      {res && res.status !== 'idle' && res.status !== 'running' && (
                        <div className="rounded border border-[#E3E8EE] bg-[#0A2540] p-2.5 font-mono text-xs text-[#E6EDF3] dark:border-white/10 dark:bg-[#04111F]">
                          <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-wider text-[#7C93AB]">
                            <span>{t.tcActualOutput}</span>
                            {res.stepCount !== undefined && res.durationMs !== undefined && (
                              <span className="tabular-nums">
                                {res.durationMs.toFixed(1)} ms • {res.stepCount} steps
                              </span>
                            )}
                          </div>

                          {res.status === 'eof' && (
                            <div className="mb-1.5 rounded border border-[#D97706]/40 bg-[#D97706]/15 px-2 py-1 text-[11px] text-[#FCD34D]">
                              {t.tcEofMessage}
                            </div>
                          )}

                          {res.status === 'timeout' && (
                            <div className="mb-1.5 rounded border border-[#D97706]/40 bg-[#D97706]/15 px-2 py-1 text-[11px] text-[#FCD34D]">
                              {t.tcTimeoutMessage}
                            </div>
                          )}

                          {res.status === 'error' && res.errorMessage && (
                            <div className="mb-1.5 whitespace-pre-wrap rounded border border-[#DF1B41]/40 bg-[#DF1B41]/15 px-2 py-1 text-[11px] text-[#FF8DA1]">
                              {res.errorMessage}
                            </div>
                          )}

                          {res.status === 'failed' ? (
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <div>
                                <div className="mb-0.5 text-[10px] text-[#FF8DA1]">{t.tcActualLabel}</div>
                                <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-words rounded border border-[#DF1B41]/30 bg-[#DF1B41]/10 p-2 text-[11px] text-[#F6F9FC]">
                                  {res.actualOutput || t.tcNoOutput}
                                </pre>
                              </div>
                              <div>
                                <div className="mb-0.5 text-[10px] text-[#3ECF8E]">{t.tcExpectedShort}</div>
                                <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-words rounded border border-[#0E9F6E]/30 bg-[#0E9F6E]/10 p-2 text-[11px] text-[#F6F9FC]">
                                  {tc.expectedOutput}
                                </pre>
                              </div>
                            </div>
                          ) : (
                            <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-words text-[11px] text-[#F6F9FC]">
                              {res.actualOutput || t.tcNoOutput}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
