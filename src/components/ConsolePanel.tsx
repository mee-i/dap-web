import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Trash2,
  ChevronDown,
  ChevronRight,
  CornerDownLeft,
  ArrowDown,
  FlaskConical,
} from 'lucide-react'
import type { TranslationDict } from '../i18n'
import type { ConsoleEntry, ExecutionMetrics } from '../hooks/useDapEngine'
import type { SessionStatus } from '../worker/types'
import type { TestCase } from './FileTabBar'

interface ConsolePanelProps {
  t: TranslationDict
  status: SessionStatus
  entries: ConsoleEntry[]
  inputMode: 'token' | 'line' | null
  stdinPreFill: string
  testCases: TestCase[]
  isKeyboardOpen?: boolean
  onStdinPreFillChange: (val: string) => void
  onSendInteractiveInput: (val: string) => void
  onClear: () => void
  onOpenTestCases?: () => void
  metrics: ExecutionMetrics | null
}

export function ConsolePanel({
  t,
  status,
  entries,
  inputMode,
  stdinPreFill,
  testCases,
  isKeyboardOpen = false,
  onStdinPreFillChange,
  onSendInteractiveInput,
  onClear,
  onOpenTestCases,
  metrics,
}: ConsolePanelProps) {
  const [liveInput, setLiveInput] = useState('')
  const [inputHistory, setInputHistory] = useState<string[]>([])
  const [historyIdx, setHistoryIdx] = useState<number>(-1)
  const [showPreFill, setShowPreFill] = useState(false)
  const [showScrollBottom, setShowScrollBottom] = useState(false)

  const terminalScrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const isAtBottomRef = useRef(true)
  const prevInputModeRef = useRef<'token' | 'line' | null>(null)

  const isSessionActive =
    status === 'running' || status === 'waiting_input' || inputMode !== null

  const scrollTerminalToBottom = useCallback(() => {
    const el = terminalScrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
    isAtBottomRef.current = true
    setShowScrollBottom(false)
  }, [])

  // Local container-only auto-scroll (never calls scrollIntoView so outer mobile viewport never resets/jumps)
  useEffect(() => {
    if (entries.length === 0) {
      isAtBottomRef.current = true
      setShowScrollBottom(false)
      return
    }
    if (!isAtBottomRef.current) return
    const raf = window.requestAnimationFrame(() => {
      const el = terminalScrollRef.current
      if (el) {
        el.scrollTop = el.scrollHeight
      }
    })
    return () => window.cancelAnimationFrame(raf)
  }, [entries, inputMode])

  // Keep latest terminal output visible when mobile keyboard opens and shrinks the scroll container
  useEffect(() => {
    const el = terminalScrollRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      if (isAtBottomRef.current) {
        el.scrollTop = el.scrollHeight
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Focus input ONLY when transitioning into waiting_input, using preventScroll so mobile page never jumps
  useEffect(() => {
    const prev = prevInputModeRef.current
    prevInputModeRef.current = inputMode

    if (inputMode && !prev) {
      const el = terminalScrollRef.current
      if (el && isAtBottomRef.current) {
        el.scrollTop = el.scrollHeight
      }
      const inp = inputRef.current
      if (inp && document.activeElement !== inp) {
        try {
          inp.focus({ preventScroll: true })
        } catch {
          inp.focus()
        }
      }
    }
  }, [inputMode])

  const handleTerminalScroll = () => {
    const el = terminalScrollRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const atBottom = distanceFromBottom <= 36
    isAtBottomRef.current = atBottom
    setShowScrollBottom(!atBottom && entries.length > 0)
  }

  const submitCurrentInput = () => {
    if (!inputMode) return
    const valueToSend = liveInput
    if (valueToSend.length > 0) {
      setInputHistory((prev) => [...prev.slice(-49), valueToSend])
    }
    setHistoryIdx(-1)
    setLiveInput('')
    isAtBottomRef.current = true
    onSendInteractiveInput(valueToSend)
    // Keep input focused without scrolling outer page so mobile keyboard stays open for consecutive read() calls
    const inp = inputRef.current
    if (inp) {
      try {
        inp.focus({ preventScroll: true })
      } catch {
        inp.focus()
      }
    }
  }

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    submitCurrentInput()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && inputHistory.length > 0) {
      e.preventDefault()
      const nextIdx = historyIdx === -1 ? inputHistory.length - 1 : Math.max(0, historyIdx - 1)
      setHistoryIdx(nextIdx)
      setLiveInput(inputHistory[nextIdx])
    } else if (e.key === 'ArrowDown' && historyIdx !== -1) {
      e.preventDefault()
      if (historyIdx >= inputHistory.length - 1) {
        setHistoryIdx(-1)
        setLiveInput('')
      } else {
        const nextIdx = historyIdx + 1
        setHistoryIdx(nextIdx)
        setLiveInput(inputHistory[nextIdx])
      }
    }
  }

  const handleTerminalClick = () => {
    const sel = window.getSelection()?.toString()
    if (!sel && inputMode && inputRef.current) {
      try {
        inputRef.current.focus({ preventScroll: true })
      } catch {
        inputRef.current.focus()
      }
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Sub-header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E8EE] bg-[#F6F9FC] px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#0A2540]">
        <div className="flex items-center gap-2">
          <span className="font-medium text-[#0A2540] dark:text-white">{t.consoleOutput}</span>
          {inputMode && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#635BFF] dark:text-[#80E9FF]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#635BFF] dark:bg-[#80E9FF]" />
              {t.stdinInteractivePrompt} ({inputMode === 'line' ? t.stdinLineMode : t.stdinTokenMode})
            </span>
          )}
          {!inputMode && metrics && (
            <span className="font-mono text-[11px] tabular-nums text-[#697386] dark:text-[#7C93AB]">
              {t.metricsSummary(metrics.durationMs, metrics.stepCount)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPreFill((v) => !v)}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#425466] hover:bg-[#E3E8EE]/60 dark:text-[#ADBDCC] dark:hover:bg-white/10"
          >
            {showPreFill ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            {t.stdinPreFill}
            {stdinPreFill.trim().length > 0 && (
              <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-[#635BFF]" />
            )}
          </button>
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[#697386] hover:bg-[#E3E8EE]/60 hover:text-[#0A2540] dark:text-[#7C93AB] dark:hover:bg-white/10 dark:hover:text-white"
          >
            <Trash2 className="h-3 w-3" />
            {t.clearConsole}
          </button>
        </div>
      </div>

      {/* Optional pre-filled stdin drawer */}
      {showPreFill && (
        <div className="border-b border-[#E3E8EE] bg-white p-2 dark:border-white/10 dark:bg-[#0A2540]">
          {testCases.length > 0 && (
            <div className="mb-1.5 flex flex-wrap items-center gap-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#697386] dark:text-[#7C93AB]">
                <FlaskConical className="h-3 w-3" />
                {t.tcQuickLoad}:
              </span>
              {testCases.map((tc) => {
                const isActive = stdinPreFill === tc.input
                return (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => onStdinPreFillChange(tc.input)}
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] transition ${
                      isActive
                        ? 'border-[#635BFF] bg-[#635BFF]/10 font-semibold text-[#635BFF] dark:bg-[#635BFF]/25 dark:text-[#80E9FF]'
                        : 'border-[#E3E8EE] bg-[#F6F9FC] text-[#425466] hover:border-[#635BFF]/50 dark:border-white/15 dark:bg-[#06182C] dark:text-[#ADBDCC]'
                    }`}
                  >
                    {tc.name}
                  </button>
                )
              })}
              {onOpenTestCases && (
                <button
                  type="button"
                  onClick={onOpenTestCases}
                  className="ml-auto text-[10px] font-medium text-[#635BFF] hover:underline dark:text-[#80E9FF]"
                >
                  {t.tcManageAll}
                </button>
              )}
            </div>
          )}
          <textarea
            value={stdinPreFill}
            onChange={(e) => onStdinPreFillChange(e.target.value)}
            rows={3}
            placeholder={t.stdinPlaceholder}
            className="w-full resize-y rounded border border-[#E3E8EE] bg-[#F6F9FC] p-2 font-mono text-[16px] text-[#0A2540] outline-none focus:border-[#635BFF] sm:text-xs dark:border-white/15 dark:bg-[#06182C] dark:text-white"
          />
        </div>
      )}

      {/* Stripe Shell Deep Navy Terminal Surface */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0A2540] dark:bg-[#06182C]">
        <div
          ref={terminalScrollRef}
          onScroll={handleTerminalScroll}
          onClick={handleTerminalClick}
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 font-mono text-[13px] leading-relaxed text-[#E6EDF3] ${
            inputMode ? 'cursor-text' : ''
          }`}
        >
          {entries.length === 0 && !inputMode ? (
            <p className="text-xs text-[#7C93AB]">{t.consoleEmpty}</p>
          ) : (
            <div className="whitespace-pre-wrap break-words">
              {entries.map((entry) => (
                <span
                  key={entry.id}
                  className={
                    entry.kind === 'error'
                      ? 'my-1 block rounded border border-[#DF1B41]/30 bg-[#DF1B41]/10 px-2.5 py-1.5 text-[#FF8DA1]'
                      : entry.kind === 'stdin'
                        ? 'text-[#80E9FF]'
                        : entry.kind === 'info'
                          ? 'text-[#7C93AB]'
                          : 'text-[#F6F9FC]'
                  }
                >
                  {entry.text}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Floating Jump-to-Bottom pill when user scrolls up */}
        {showScrollBottom && (
          <button
            type="button"
            onClick={scrollTerminalToBottom}
            className="absolute right-3 bottom-14 z-10 inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#0D2B4A]/95 px-2.5 py-1 text-[11px] font-medium text-[#80E9FF] shadow-md backdrop-blur transition hover:bg-[#133A63]"
          >
            <ArrowDown className="h-3 w-3" />
            <span>{t.consoleScrollBottom}</span>
          </button>
        )}

        {/* Docked persistent terminal input bar — stays mounted during active sessions so mobile keyboard never dismisses or resets page scroll */}
        {isSessionActive && (
          <form
            onSubmit={handleSubmit}
            className={`${isKeyboardOpen ? '' : 'pb-safe'} flex shrink-0 items-center gap-2 border-t px-3 py-2 transition ${
              inputMode
                ? 'border-[#80E9FF]/35 bg-[#0D2B4A]'
                : 'border-white/10 bg-[#081F36] opacity-75'
            }`}
          >
            <span
              className={`select-none font-mono font-semibold ${
                inputMode ? 'text-[#80E9FF]' : 'text-[#7C93AB]'
              }`}
            >
              ❯
            </span>
            <input
              ref={inputRef}
              type="text"
              value={liveInput}
              onChange={(e) => setLiveInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={inputMode ? t.stdinInputPlaceholder : t.stdinWaitingSession}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="send"
              className="min-w-0 flex-1 bg-transparent font-mono text-[16px] text-white caret-[#80E9FF] outline-none placeholder:text-[#7C93AB]/70 sm:text-[13px]"
            />
            <button
              type="submit"
              disabled={!inputMode}
              onMouseDown={(e) => e.preventDefault()}
              title={t.stdinSend}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-white/20 disabled:opacity-40"
            >
              <CornerDownLeft className="h-3 w-3" />
              <span>Enter</span>
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
