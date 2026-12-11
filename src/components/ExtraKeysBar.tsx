import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Undo2,
  Redo2,
  Sparkles,
  ChevronUp,
  ChevronDown,
} from 'lucide-react'
import type { TranslationDict } from '../i18n'
import type { EditorKeyAction } from './DapEditor'

interface ExtraKeysBarProps {
  t: TranslationDict
  isKeyboardOpen?: boolean
  floatingBottom?: number | null
  onAction: (action: EditorKeyAction, select?: boolean) => void
  onInsertText: (text: string, cursorOffset?: number) => void
}

interface QuickSymbol {
  label: string
  insert: string
  cursorOffset?: number
}

const DAP_SYMBOLS: QuickSymbol[] = [
  { label: '<-', insert: ' <- ' },
  { label: '->', insert: '->' },
  { label: '!=', insert: ' != ' },
  { label: '==', insert: ' == ' },
  { label: '<=', insert: ' <= ' },
  { label: '>=', insert: ' >= ' },
  { label: '""', insert: '""', cursorOffset: 1 },
  { label: '()', insert: '()', cursorOffset: 1 },
  { label: '[]', insert: '[]', cursorOffset: 1 },
  { label: '{{}}', insert: '{{  }}', cursorOffset: 3 },
  { label: ':', insert: ' : ' },
  { label: ',', insert: ', ' },
]

export function ExtraKeysBar({
  t,
  isKeyboardOpen = false,
  floatingBottom = null,
  onAction,
  onInsertText,
}: ExtraKeysBarProps) {
  const [selectMode, setSelectMode] = useState(false)
  const [showSymbols, setShowSymbols] = useState(true)

  const repeatTimeoutRef = useRef<number | null>(null)
  const repeatIntervalRef = useRef<number | null>(null)

  const stopRepeat = () => {
    if (repeatTimeoutRef.current !== null) {
      window.clearTimeout(repeatTimeoutRef.current)
      repeatTimeoutRef.current = null
    }
    if (repeatIntervalRef.current !== null) {
      window.clearInterval(repeatIntervalRef.current)
      repeatIntervalRef.current = null
    }
  }

  useEffect(() => stopRepeat, [])

  const startRepeatableAction = (
    e: React.PointerEvent<HTMLButtonElement>,
    action: EditorKeyAction,
    repeatable = false,
  ) => {
    // Prevent default so tapping never blurs CodeMirror or dismisses mobile keyboard
    e.preventDefault()
    stopRepeat()
    onAction(action, selectMode)

    if (repeatable) {
      repeatTimeoutRef.current = window.setTimeout(() => {
        repeatIntervalRef.current = window.setInterval(() => {
          onAction(action, selectMode)
        }, 68)
      }, 320)
    }
  }

  const handleSymbolPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    sym: QuickSymbol,
  ) => {
    e.preventDefault()
    onInsertText(sym.insert, sym.cursorOffset)
  }

  const keyBtnClass =
    'inline-flex h-7 min-w-[32px] shrink-0 select-none items-center justify-center rounded border border-[#E3E8EE] bg-white px-2 font-mono text-[11px] font-medium text-[#0A2540] shadow-[0_1px_0_rgba(10,37,64,0.06)] active:scale-95 active:bg-[#635BFF] active:text-white dark:border-white/15 dark:bg-[#0D2B4A] dark:text-[#E6EDF3] dark:active:bg-[#635BFF]'

  const isFloating = floatingBottom !== null && floatingBottom !== undefined

  return (
    <div
      style={isFloating ? { bottom: `${floatingBottom}px` } : undefined}
      className={`${
        isFloating ? 'fixed inset-x-0 z-40 shadow-lg' : 'shrink-0'
      } ${
        isKeyboardOpen ? '' : 'pb-safe'
      } select-none border-t border-[#E3E8EE] bg-[#F6F9FC] dark:border-white/10 dark:bg-[#06182C]`}
      onMouseDown={(e) => e.preventDefault()}
    >
      {/* Row 1: ESC, TAB, Arrows, Home/End, PgUp/PgDn, Selection, Undo/Redo, Suggest */}
      <div className="flex items-center gap-1 overflow-x-auto px-2 py-1">
        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'escape')}
          title="Escape"
          className={keyBtnClass}
        >
          ESC
        </button>
        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'tab')}
          title="Tab"
          className={keyBtnClass}
        >
          TAB
        </button>
        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'shiftTab')}
          title="Shift + Tab"
          className={keyBtnClass}
        >
          ⇧TAB
        </button>

        <span className="mx-0.5 h-4 w-px shrink-0 bg-[#E3E8EE] dark:bg-white/10" />

        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'left', true)}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
          title={t.keyLeft}
          aria-label={t.keyLeft}
          className={keyBtnClass}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'down', true)}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
          title={t.keyDown}
          aria-label={t.keyDown}
          className={keyBtnClass}
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'up', true)}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
          title={t.keyUp}
          aria-label={t.keyUp}
          className={keyBtnClass}
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'right', true)}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
          title={t.keyRight}
          aria-label={t.keyRight}
          className={keyBtnClass}
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </button>

        <span className="mx-0.5 h-4 w-px shrink-0 bg-[#E3E8EE] dark:bg-white/10" />

        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'home')}
          title="Home"
          className={keyBtnClass}
        >
          HOME
        </button>
        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'end')}
          title="End"
          className={keyBtnClass}
        >
          END
        </button>
        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'pageUp', true)}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
          title="Page Up"
          className={keyBtnClass}
        >
          PGUP
        </button>
        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'pageDown', true)}
          onPointerUp={stopRepeat}
          onPointerLeave={stopRepeat}
          onPointerCancel={stopRepeat}
          title="Page Down"
          className={keyBtnClass}
        >
          PGDN
        </button>

        <span className="mx-0.5 h-4 w-px shrink-0 bg-[#E3E8EE] dark:bg-white/10" />

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault()
            setSelectMode((s) => !s)
          }}
          title={t.keySelectMode}
          className={`inline-flex h-7 shrink-0 select-none items-center justify-center rounded border px-2 font-mono text-[11px] font-semibold transition ${
            selectMode
              ? 'border-[#635BFF] bg-[#635BFF] text-white'
              : 'border-[#E3E8EE] bg-white text-[#425466] dark:border-white/15 dark:bg-[#0D2B4A] dark:text-[#ADBDCC]'
          }`}
        >
          SEL
        </button>

        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'undo')}
          title="Undo"
          aria-label="Undo"
          className={keyBtnClass}
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'redo')}
          title="Redo"
          aria-label="Redo"
          className={keyBtnClass}
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onPointerDown={(e) => startRepeatableAction(e, 'autocomplete')}
          title={t.suggestShortcut}
          className={`${keyBtnClass} gap-1 text-[#635BFF] dark:text-[#80E9FF]`}
        >
          <Sparkles className="h-3 w-3" />
          <span>AUTO</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault()
            setShowSymbols((v) => !v)
          }}
          title={t.extraKeysSymbols}
          className="ml-auto inline-flex h-7 shrink-0 items-center gap-0.5 rounded px-1.5 font-mono text-[10px] font-medium text-[#697386] hover:bg-[#E3E8EE]/60 dark:text-[#7C93AB] dark:hover:bg-white/10"
        >
          <span>SYM</span>
          {showSymbols ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
        </button>
      </div>

      {/* Row 2: Quick DAP Operators & Brackets */}
      {showSymbols && (
        <div className="flex items-center gap-1 overflow-x-auto border-t border-[#E3E8EE]/70 px-2 py-1 dark:border-white/10">
          {DAP_SYMBOLS.map((sym) => (
            <button
              key={sym.label}
              type="button"
              onPointerDown={(e) => handleSymbolPointerDown(e, sym)}
              className="inline-flex h-6 min-w-[30px] shrink-0 select-none items-center justify-center rounded border border-[#E3E8EE] bg-white px-2 font-mono text-[11px] font-medium text-[#635BFF] active:scale-95 active:bg-[#635BFF] active:text-white dark:border-white/15 dark:bg-[#0A2540] dark:text-[#80E9FF] dark:active:bg-[#635BFF] dark:active:text-white"
            >
              {sym.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
