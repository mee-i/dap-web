import { useEffect, useRef, useState } from 'react'
import {
  Play,
  Bug,
  Square,
  Pause,
  StepForward,
  ArrowDownToLine,
  ArrowUpFromLine,
  FastForward,
  Upload,
  Download,
  Sun,
  Moon,
  ChevronDown,
  FilePlus2,
  ArrowUpRight,
  MoreVertical,
  BookOpen,
} from 'lucide-react'
import type { Language, TranslationDict } from '../i18n'
import type { DebugCommand, ExecutionEngine, SessionStatus } from '../worker/types'
import { DAP_EXAMPLES } from '../data/examples'

interface ToolbarProps {
  t: TranslationDict
  lang: Language
  onToggleLang: () => void
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  wasmReady: boolean
  wasmVersion: string
  wasmError: string | null
  engine: ExecutionEngine
  onEngineChange: (engine: ExecutionEngine) => void
  selectedExampleId: string | null
  onSelectExample: (id: string) => void
  onNewBlankFile: () => void
  status: SessionStatus
  hasCode: boolean
  onRun: () => void
  onDebug: () => void
  onDebugCommand: (cmd: DebugCommand) => void
  onImportFile: (name: string, content: string) => void
  onExportFile: () => void
}

const APP_VERSION = 'v1.1.1'

export function Toolbar({
  t,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  wasmReady,
  wasmVersion,
  wasmError,
  engine,
  onEngineChange,
  selectedExampleId,
  onSelectExample,
  onNewBlankFile,
  status,
  hasCode,
  onRun,
  onDebug,
  onDebugCommand,
  onImportFile,
  onExportFile,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const exampleMenuRef = useRef<HTMLDivElement | null>(null)
  const moreMenuRef = useRef<HTMLDivElement | null>(null)
  const [examplesOpen, setExamplesOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)

  const isBusy = status === 'running' || status === 'paused' || status === 'waiting_input'
  const isPaused = status === 'paused'

  useEffect(() => {
    if (!examplesOpen && !moreOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (examplesOpen && exampleMenuRef.current && !exampleMenuRef.current.contains(e.target as Node)) {
        setExamplesOpen(false)
      }
      if (moreOpen && moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExamplesOpen(false)
        setMoreOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [examplesOpen, moreOpen])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportFile(file.name, reader.result)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const engineDotClass = wasmError
    ? 'bg-[#DF1B41]'
    : wasmReady
      ? 'bg-[#0E9F6E]'
      : 'animate-pulse bg-[#D97706]'

  return (
    <header className="border-b border-[#E3E8EE] bg-white/95 backdrop-blur lg:bg-white lg:backdrop-blur-none dark:border-white/10 dark:bg-[#0A2540]/95 dark:lg:bg-[#0A2540]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".dap,.txt"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Main Header Row — single compact row on mobile, full desktop bar on md+ */}
      <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 sm:px-3 md:py-2">
        {/* Left: Wordmark + Engine Status */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className={`h-2 w-2 shrink-0 rounded-full sm:hidden ${engineDotClass}`} />
            <span className="font-mono text-[15px] font-semibold tracking-[-0.04em] text-[#0A2540] dark:text-white">
              dap
            </span>
            <span className="hidden text-[#CBD5E1] sm:inline dark:text-white/20">/</span>
            <a
              href="https://github.com/mee-i/dap-web"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-0.5 text-xs font-medium text-[#425466] transition hover:text-[#635BFF] sm:inline-flex dark:text-[#ADBDCC] dark:hover:text-[#80E9FF]"
              title="https://github.com/mee-i/dap-web"
            >
              <span>mee-i/dap-web</span>
              <ArrowUpRight className="h-3 w-3 opacity-70" />
            </a>
          </div>

          <div
            className="hidden items-center gap-1.5 border-l border-[#E3E8EE] pl-3 text-[11px] text-[#697386] sm:flex dark:border-white/10 dark:text-[#7C93AB]"
            title={wasmReady ? `DAP Web ${APP_VERSION} (Engine ${wasmVersion || 'v1.0.3'})` : undefined}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${engineDotClass}`} />
            <span className="font-mono tabular-nums">
              {wasmError ? t.engineError : wasmReady ? APP_VERSION : t.loadingEngine}
            </span>
          </div>
        </div>

        {/* Center/Right: Execution Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {/* Examples Dropdown */}
          <div ref={exampleMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false)
                setExamplesOpen((v) => !v)
              }}
              title={t.useExampleBtn}
              className="stripe-btn-secondary inline-flex h-8 items-center gap-1 rounded px-2 text-xs font-medium transition sm:gap-1.5 sm:px-2.5"
            >
              <BookOpen className="h-3.5 w-3.5 opacity-75 sm:hidden" />
              <span className="hidden sm:inline">{t.useExampleBtn}</span>
              <ChevronDown className="h-3 w-3 opacity-60" />
            </button>

            {examplesOpen && (
              <div className="stripe-card-shadow fixed top-12 right-2 left-2 z-50 overflow-hidden rounded-md border border-[#E3E8EE] bg-white sm:absolute sm:top-auto sm:right-auto sm:left-0 sm:mt-1.5 sm:w-80 dark:border-white/15 dark:bg-[#0A2540]">
                <div className="flex items-center justify-between border-b border-[#E3E8EE] bg-[#F6F9FC] px-3 py-2 dark:border-white/10 dark:bg-[#06182C]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#697386] dark:text-[#7C93AB]">
                    {t.examples}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onNewBlankFile()
                      setExamplesOpen(false)
                    }}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#425466] hover:bg-[#E3E8EE]/60 dark:text-[#ADBDCC] dark:hover:bg-white/10"
                  >
                    <FilePlus2 className="h-3 w-3" />
                    {t.newBlankFile}
                  </button>
                </div>
                <div className="max-h-[65vh] divide-y divide-[#E3E8EE] overflow-auto sm:max-h-80 dark:divide-white/10">
                  {DAP_EXAMPLES.map((ex) => {
                    const isSelected = selectedExampleId === ex.id
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => {
                          onSelectExample(ex.id)
                          setExamplesOpen(false)
                        }}
                        className={`block w-full px-3 py-2.5 text-left transition ${
                          isSelected
                            ? 'bg-[#635BFF]/8 dark:bg-[#635BFF]/20'
                            : 'hover:bg-[#F6F9FC] dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#0A2540] dark:text-white">
                            {lang === 'id' ? ex.titleId : ex.titleEn}
                          </span>
                          <span className="font-mono text-[10px] text-[#697386] dark:text-[#7C93AB]">
                            {ex.fileName}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#425466] dark:text-[#ADBDCC]">
                          {lang === 'id' ? ex.descriptionId : ex.descriptionEn}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Engine Selector (Desktop inline; on mobile inside More menu) */}
          <select
            aria-label={t.engine}
            value={engine}
            onChange={(e) => onEngineChange(e.target.value as ExecutionEngine)}
            disabled={isBusy}
            className="stripe-btn-secondary hidden h-8 rounded px-2 text-xs font-medium outline-none disabled:opacity-50 md:block"
          >
            <option value="interpreter" className="dark:bg-[#0A2540]">
              {t.engineInterpreter}
            </option>
            <option value="vm" className="dark:bg-[#0A2540]">
              {t.engineVM}
            </option>
          </select>

          {/* Primary Action: Run */}
          <button
            type="button"
            onClick={onRun}
            disabled={!wasmReady || !hasCode}
            className="inline-flex h-8 items-center gap-1.5 rounded bg-[#635BFF] px-2.5 text-xs font-medium text-white shadow-xs transition hover:bg-[#5349F0] disabled:cursor-not-allowed disabled:opacity-45 sm:px-3"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>{t.run}</span>
          </button>

          {/* Secondary Action: Debug */}
          <button
            type="button"
            onClick={onDebug}
            disabled={!wasmReady || !hasCode}
            title={t.debug}
            className="stripe-btn-secondary inline-flex h-8 items-center gap-1.5 rounded px-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45 sm:px-2.5"
          >
            <Bug className="h-3.5 w-3.5 text-[#635BFF] dark:text-[#80E9FF]" />
            <span className="hidden sm:inline">{t.debug}</span>
          </button>

          {/* Desktop Segmented Step Controls */}
          <div className="hidden h-8 items-center divide-x divide-[#E3E8EE] overflow-hidden rounded border border-[#E3E8EE] bg-[#F6F9FC] md:flex dark:divide-white/10 dark:border-white/15 dark:bg-[#06182C]">
            <button
              type="button"
              onClick={() => onDebugCommand(isPaused ? 'continue' : 'pause')}
              disabled={!isBusy}
              title={isPaused ? t.continue : t.pause}
              aria-label={isPaused ? t.continue : t.pause}
              className="inline-flex h-full w-7 items-center justify-center text-[#0A2540] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30 dark:text-white dark:hover:bg-white/10"
            >
              {isPaused ? (
                <FastForward className="h-3.5 w-3.5 text-[#635BFF] dark:text-[#80E9FF]" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onDebugCommand('step_over')}
              disabled={!isPaused}
              title={t.stepOver}
              aria-label={t.stepOver}
              className="inline-flex h-full w-7 items-center justify-center text-[#0A2540] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30 dark:text-white dark:hover:bg-white/10"
            >
              <StepForward className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDebugCommand('step_into')}
              disabled={!isPaused}
              title={t.stepInto}
              aria-label={t.stepInto}
              className="inline-flex h-full w-7 items-center justify-center text-[#0A2540] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30 dark:text-white dark:hover:bg-white/10"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDebugCommand('step_out')}
              disabled={!isPaused}
              title={t.stepOut}
              aria-label={t.stepOut}
              className="inline-flex h-full w-7 items-center justify-center text-[#0A2540] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30 dark:text-white dark:hover:bg-white/10"
            >
              <ArrowUpFromLine className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDebugCommand('stop')}
              disabled={!isBusy}
              title={t.stop}
              aria-label={t.stop}
              className="inline-flex h-full w-7 items-center justify-center text-[#DF1B41] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10"
            >
              <Square className="h-3 w-3 fill-current" />
            </button>
          </div>

          {/* Mobile Quick Stop button when busy */}
          {isBusy && (
            <button
              type="button"
              onClick={() => onDebugCommand('stop')}
              title={t.stop}
              aria-label={t.stop}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#DF1B41]/30 bg-[#DF1B41]/10 text-[#DF1B41] transition hover:bg-[#DF1B41] hover:text-white md:hidden"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          )}
        </div>

        {/* Utility Controls: Full on md+, Overflow Menu ⋮ on mobile */}
        <div className="flex items-center gap-1">
          <div className="hidden items-center gap-1 md:flex">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={t.importFile}
              className="stripe-btn-secondary inline-flex h-8 items-center gap-1 rounded px-2 text-xs font-medium transition"
            >
              <Upload className="h-3.5 w-3.5 opacity-70" />
              <span className="hidden xl:inline">{t.importFile}</span>
            </button>
            <button
              type="button"
              onClick={onExportFile}
              title={t.exportFile}
              className="stripe-btn-secondary inline-flex h-8 items-center gap-1 rounded px-2 text-xs font-medium transition"
            >
              <Download className="h-3.5 w-3.5 opacity-70" />
              <span className="hidden xl:inline">{t.exportFile}</span>
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              title={t.langToggle}
              className="stripe-btn-secondary inline-flex h-8 items-center rounded px-2 font-mono text-[11px] font-semibold transition"
            >
              {lang.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              title={t.themeToggle}
              aria-label={t.themeToggle}
              className="stripe-btn-secondary inline-flex h-8 w-8 items-center justify-center rounded transition"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Mobile Overflow Menu ⋮ */}
          <div ref={moreMenuRef} className="relative md:hidden">
            <button
              type="button"
              onClick={() => {
                setExamplesOpen(false)
                setMoreOpen((v) => !v)
              }}
              title={t.moreMenu}
              aria-label={t.moreMenu}
              className="stripe-btn-secondary inline-flex h-8 w-8 items-center justify-center rounded transition"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {moreOpen && (
              <div className="stripe-card-shadow absolute right-0 z-50 mt-1.5 w-60 overflow-hidden rounded-md border border-[#E3E8EE] bg-white p-2 text-xs dark:border-white/15 dark:bg-[#0A2540]">
                {/* Engine status & selector */}
                <div className="mb-2 border-b border-[#E3E8EE] pb-2 dark:border-white/10">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#697386] dark:text-[#7C93AB]">
                    <span>{t.engine}</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                      <span className={`h-1.5 w-1.5 rounded-full ${engineDotClass}`} />
                      {wasmError ? t.engineError : wasmReady ? APP_VERSION : t.loadingEngine}
                    </span>
                  </div>
                  <select
                    aria-label={t.engine}
                    value={engine}
                    onChange={(e) => onEngineChange(e.target.value as ExecutionEngine)}
                    disabled={isBusy}
                    className="stripe-btn-secondary h-8 w-full rounded px-2 text-xs font-medium outline-none disabled:opacity-50"
                  >
                    <option value="interpreter" className="dark:bg-[#0A2540]">
                      {t.engineInterpreter}
                    </option>
                    <option value="vm" className="dark:bg-[#0A2540]">
                      {t.engineVM}
                    </option>
                  </select>
                </div>

                {/* File actions */}
                <div className="space-y-1 border-b border-[#E3E8EE] pb-2 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      fileInputRef.current?.click()
                      setMoreOpen(false)
                    }}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[#0A2540] hover:bg-[#F6F9FC] dark:text-white dark:hover:bg-white/10"
                  >
                    <Upload className="h-3.5 w-3.5 opacity-70" />
                    <span>{t.importFile}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onExportFile()
                      setMoreOpen(false)
                    }}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[#0A2540] hover:bg-[#F6F9FC] dark:text-white dark:hover:bg-white/10"
                  >
                    <Download className="h-3.5 w-3.5 opacity-70" />
                    <span>{t.exportFile}</span>
                  </button>
                </div>

                {/* Language & Theme */}
                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleLang}
                    className="stripe-btn-secondary flex h-8 flex-1 items-center justify-center gap-1 rounded font-mono text-[11px] font-semibold"
                  >
                    <span>{t.langToggle}:</span>
                    <span className="text-[#635BFF] dark:text-[#80E9FF]">{lang.toUpperCase()}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="stripe-btn-secondary inline-flex h-8 items-center justify-center gap-1 rounded px-2.5 text-[11px] font-medium"
                  >
                    {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                    <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                  </button>
                </div>

                {/* Repo link */}
                <a
                  href="https://github.com/mee-i/dap-web"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 flex items-center justify-between border-t border-[#E3E8EE] pt-2 text-[11px] text-[#697386] hover:text-[#635BFF] dark:border-white/10 dark:text-[#7C93AB] dark:hover:text-[#80E9FF]"
                >
                  <span>github.com/mee-i/dap-web</span>
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contextual Mobile Step-Debugger Bar (only visible on < md when session is active/paused) */}
      {isBusy && (
        <div className="flex items-center justify-between gap-1 border-t border-[#E3E8EE] bg-[#F6F9FC] px-2.5 py-1 md:hidden dark:border-white/10 dark:bg-[#06182C]">
          <div className="flex flex-1 items-center gap-1">
            <button
              type="button"
              onClick={() => onDebugCommand(isPaused ? 'continue' : 'pause')}
              className="stripe-btn-secondary inline-flex h-7 flex-1 items-center justify-center gap-1 rounded px-2 text-[11px] font-medium"
            >
              {isPaused ? (
                <>
                  <FastForward className="h-3.5 w-3.5 text-[#635BFF] dark:text-[#80E9FF]" />
                  <span>{t.continue}</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>{t.pause}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onDebugCommand('step_over')}
              disabled={!isPaused}
              title={t.stepOver}
              className="stripe-btn-secondary inline-flex h-7 w-9 items-center justify-center rounded disabled:opacity-35"
            >
              <StepForward className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDebugCommand('step_into')}
              disabled={!isPaused}
              title={t.stepInto}
              className="stripe-btn-secondary inline-flex h-7 w-9 items-center justify-center rounded disabled:opacity-35"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDebugCommand('step_out')}
              disabled={!isPaused}
              title={t.stepOut}
              className="stripe-btn-secondary inline-flex h-7 w-9 items-center justify-center rounded disabled:opacity-35"
            >
              <ArrowUpFromLine className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
