import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  Image as ImageIcon,
  Copy,
  Check,
  GitFork,
} from 'lucide-react'
import type { Language, TranslationDict } from '../i18n'
import type { AnalyzeResultDTO } from '../worker/types'
import {
  buildFlowchartsFromAst,
  type FlowchartDiagram,
  type FlowNode,
} from '../utils/dapFlowchart'

interface FlowchartPanelProps {
  t: TranslationDict
  lang: Language
  analysis: AnalyzeResultDTO | null
  theme: 'dark' | 'light'
}

interface Palette {
  bg: string
  edge: string
  edgeLabelBg: string
  edgeLabelText: string
  terminatorFill: string
  terminatorStroke: string
  terminatorText: string
  processFill: string
  processStroke: string
  processText: string
  ioFill: string
  ioStroke: string
  ioText: string
  decisionFill: string
  decisionStroke: string
  decisionText: string
  subroutineFill: string
  subroutineStroke: string
  subroutineText: string
  jumpFill: string
  jumpStroke: string
  jumpText: string
  junctionFill: string
}

const LIGHT_PALETTE: Palette = {
  bg: '#FFFFFF',
  edge: '#697386',
  edgeLabelBg: '#FFFFFF',
  edgeLabelText: '#425466',
  terminatorFill: '#635BFF',
  terminatorStroke: '#5349F0',
  terminatorText: '#FFFFFF',
  processFill: '#F6F9FC',
  processStroke: '#CBD5E1',
  processText: '#0A2540',
  ioFill: '#ECFEFF',
  ioStroke: '#0891B2',
  ioText: '#0E4F5C',
  decisionFill: '#FFFBEB',
  decisionStroke: '#D97706',
  decisionText: '#78350F',
  subroutineFill: '#EEF2FF',
  subroutineStroke: '#635BFF',
  subroutineText: '#312E81',
  jumpFill: '#FFF1F2',
  jumpStroke: '#DF1B41',
  jumpText: '#9F1239',
  junctionFill: '#697386',
}

const DARK_PALETTE: Palette = {
  bg: '#06182C',
  edge: '#7C93AB',
  edgeLabelBg: '#06182C',
  edgeLabelText: '#ADBDCC',
  terminatorFill: '#635BFF',
  terminatorStroke: '#80E9FF',
  terminatorText: '#FFFFFF',
  processFill: '#0D2B4A',
  processStroke: '#294D73',
  processText: '#F6F9FC',
  ioFill: '#09344A',
  ioStroke: '#38BDF8',
  ioText: '#BAE6FD',
  decisionFill: '#3B280D',
  decisionStroke: '#F59E0B',
  decisionText: '#FDE68A',
  subroutineFill: '#1E2154',
  subroutineStroke: '#818CF8',
  subroutineText: '#E0E7FF',
  jumpFill: '#451225',
  jumpStroke: '#FB7185',
  jumpText: '#FECDD3',
  junctionFill: '#80E9FF',
}

function renderNodeShape(node: FlowNode, p: Palette) {
  const { x, y, width: w, height: h, kind, lines } = node
  const left = x - w / 2
  const top = y - h / 2

  if (kind === 'junction') {
    return <circle cx={x} cy={y} r={3.5} fill={p.junctionFill} />
  }

  let fill = p.processFill
  let stroke = p.processStroke
  let textColor = p.processText
  let shape: React.ReactNode

  switch (kind) {
    case 'terminator':
      fill = p.terminatorFill
      stroke = p.terminatorStroke
      textColor = p.terminatorText
      shape = (
        <rect
          x={left}
          y={top}
          width={w}
          height={h}
          rx={h / 2}
          ry={h / 2}
          fill={fill}
          stroke={stroke}
          strokeWidth={1.6}
        />
      )
      break

    case 'io': {
      fill = p.ioFill
      stroke = p.ioStroke
      textColor = p.ioText
      const skew = 12
      const pts = `${left + skew},${top} ${left + w},${top} ${left + w - skew},${top + h} ${left},${top + h}`
      shape = <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={1.5} />
      break
    }

    case 'decision': {
      fill = p.decisionFill
      stroke = p.decisionStroke
      textColor = p.decisionText
      const pts = `${x},${top} ${left + w},${y} ${x},${top + h} ${left},${y}`
      shape = <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={1.5} />
      break
    }

    case 'subroutine':
      fill = p.subroutineFill
      stroke = p.subroutineStroke
      textColor = p.subroutineText
      shape = (
        <g>
          <rect
            x={left}
            y={top}
            width={w}
            height={h}
            rx={4}
            fill={fill}
            stroke={stroke}
            strokeWidth={1.5}
          />
          <line x1={left + 9} y1={top} x2={left + 9} y2={top + h} stroke={stroke} strokeWidth={1.3} />
          <line
            x1={left + w - 9}
            y1={top}
            x2={left + w - 9}
            y2={top + h}
            stroke={stroke}
            strokeWidth={1.3}
          />
        </g>
      )
      break

    case 'jump':
      fill = p.jumpFill
      stroke = p.jumpStroke
      textColor = p.jumpText
      shape = (
        <rect
          x={left}
          y={top}
          width={w}
          height={h}
          rx={14}
          fill={fill}
          stroke={stroke}
          strokeWidth={1.4}
          strokeDasharray="4 2"
        />
      )
      break

    default:
      shape = (
        <rect
          x={left}
          y={top}
          width={w}
          height={h}
          rx={6}
          fill={fill}
          stroke={stroke}
          strokeWidth={1.5}
        />
      )
      break
  }

  const lineHeight = 15
  const startY = y - ((lines.length - 1) * lineHeight) / 2

  return (
    <g>
      {shape}
      <text
        x={x}
        textAnchor="middle"
        fill={textColor}
        fontSize={kind === 'terminator' ? 12 : 11.5}
        fontWeight={kind === 'terminator' || kind === 'decision' ? 600 : 500}
        fontFamily="'IBM Plex Mono', ui-monospace, monospace"
      >
        {lines.map((line, idx) => (
          <tspan key={idx} x={x} y={startY + idx * lineHeight} dominantBaseline="central">
            {line}
          </tspan>
        ))}
      </text>
    </g>
  )
}

function buildRoundedOrthogonalPath(points: { x: number; y: number }[], radius = 8): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`
  }

  let d = `M ${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    const next = points[i + 1]

    const dx1 = curr.x - prev.x
    const dy1 = curr.y - prev.y
    const len1 = Math.hypot(dx1, dy1)

    const dx2 = next.x - curr.x
    const dy2 = next.y - curr.y
    const len2 = Math.hypot(dx2, dy2)

    const r = Math.min(radius, len1 / 2, len2 / 2)
    if (r < 0.5) {
      d += ` L ${curr.x} ${curr.y}`
      continue
    }

    const p1x = curr.x - (dx1 / len1) * r
    const p1y = curr.y - (dy1 / len1) * r
    const p2x = curr.x + (dx2 / len2) * r
    const p2y = curr.y + (dy2 / len2) * r
    d += ` L ${p1x} ${p1y} Q ${curr.x} ${curr.y} ${p2x} ${p2y}`
  }

  const last = points[points.length - 1]
  d += ` L ${last.x} ${last.y}`
  return d
}

export function FlowchartPanel({ t, lang, analysis, theme }: FlowchartPanelProps) {
  const [selectedId, setSelectedId] = useState<string>('main')
  const [zoom, setZoom] = useState<number>(1)
  const [copiedMermaid, setCopiedMermaid] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const dragStateRef = useRef<{
    startX: number
    startY: number
    scrollLeft: number
    scrollTop: number
  } | null>(null)
  const pinchStateRef = useRef<{
    startDist: number
    startZoom: number
  } | null>(null)

  const diagrams: FlowchartDiagram[] = useMemo(() => {
    if (!analysis?.ok || !analysis.ast) return []
    return buildFlowchartsFromAst(analysis.ast, analysis.programName || 'Program', {
      start: lang === 'id' ? 'Mulai' : 'Start',
      end: lang === 'id' ? 'Selesai' : 'End',
      yes: lang === 'id' ? 'Ya' : 'True',
      no: lang === 'id' ? 'Tidak' : 'False',
      emptyProgram: lang === 'id' ? '(kosong)' : '(empty)',
    })
  }, [analysis, lang])

  useEffect(() => {
    if (diagrams.length > 0 && !diagrams.some((d) => d.id === selectedId)) {
      setSelectedId(diagrams[0].id)
    }
  }, [diagrams, selectedId])

  const activeDiagram = useMemo(
    () => diagrams.find((d) => d.id === selectedId) ?? diagrams[0] ?? null,
    [diagrams, selectedId],
  )

  // Two-finger pinch-to-zoom on touch devices (leaves 1-finger native scrolling untouched)
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const getTouchDist = (touches: TouchList) => {
      const dx = touches[0].clientX - touches[1].clientX
      const dy = touches[0].clientY - touches[1].clientY
      return Math.hypot(dx, dy)
    }

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchStateRef.current = {
          startDist: getTouchDist(e.touches),
          startZoom: zoomRef.current,
        }
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStateRef.current && pinchStateRef.current.startDist > 0) {
        e.preventDefault()
        const ratio = getTouchDist(e.touches) / pinchStateRef.current.startDist
        const nextZoom = Math.max(0.3, Math.min(2.2, Number((pinchStateRef.current.startZoom * ratio).toFixed(2))))
        setZoom(nextZoom)
      }
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStateRef.current = null
      }
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    el.addEventListener('touchcancel', onTouchEnd, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [activeDiagram?.id])

  const palette = theme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE

  const handleFit = () => {
    if (!containerRef.current || !activeDiagram) return
    const availW = Math.max(240, containerRef.current.clientWidth - 28)
    const availH = Math.max(240, containerRef.current.clientHeight - 28)
    const scaleW = availW / activeDiagram.width
    const scaleH = availH / activeDiagram.height
    const fitted = Math.max(0.35, Math.min(1.15, Math.min(scaleW, scaleH)))
    setZoom(Number(fitted.toFixed(2)))
  }

  const handleCopyMermaid = async () => {
    if (!activeDiagram) return
    try {
      await navigator.clipboard.writeText(activeDiagram.mermaid)
      setCopiedMermaid(true)
      window.setTimeout(() => setCopiedMermaid(false), 1500)
    } catch {
      // ignore clipboard errors
    }
  }

  const serializeSvg = (): string | null => {
    const svg = svgRef.current
    if (!svg) return null
    const clone = svg.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    if (activeDiagram) {
      clone.setAttribute('width', String(activeDiagram.width))
      clone.setAttribute('height', String(activeDiagram.height))
    }
    return new XMLSerializer().serializeToString(clone)
  }

  const handleDownloadSvg = () => {
    if (!activeDiagram) return
    const svgText = serializeSvg()
    if (!svgText) return
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `flowchart-${activeDiagram.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDownloadPng = () => {
    if (!activeDiagram) return
    const svgText = serializeSvg()
    if (!svgText) return
    const scale = 2
    const img = new Image()
    const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(svgBlob)
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = activeDiagram.width * scale
      canvas.height = activeDiagram.height * scale
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = palette.bg
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.scale(scale, scale)
        ctx.drawImage(img, 0, 0)
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return
          const pngUrl = URL.createObjectURL(pngBlob)
          const a = document.createElement('a')
          a.href = pngUrl
          a.download = `flowchart-${activeDiagram.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.png`
          a.click()
          URL.revokeObjectURL(pngUrl)
        }, 'image/png')
      }
      URL.revokeObjectURL(url)
    }
    img.onerror = () => URL.revokeObjectURL(url)
    img.src = url
  }

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !containerRef.current) return
    setIsDragging(true)
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: containerRef.current.scrollLeft,
      scrollTop: containerRef.current.scrollTop,
    }
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStateRef.current || !containerRef.current) return
    const dx = e.clientX - dragStateRef.current.startX
    const dy = e.clientY - dragStateRef.current.startY
    containerRef.current.scrollLeft = dragStateRef.current.scrollLeft - dx
    containerRef.current.scrollTop = dragStateRef.current.scrollTop - dy
  }

  const handleMouseUp = () => {
    setIsDragging(false)
    dragStateRef.current = null
  }

  if (!analysis?.ok || !activeDiagram) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[#697386] dark:text-[#7C93AB]">
        <GitFork className="h-6 w-6 opacity-45" />
        <p className="max-w-xs">{t.flowchartEmpty}</p>
      </div>
    )
  }

  const markerId = `fc-arrow-${theme}`

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E8EE] bg-[#F6F9FC] px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#06182C]">
        <div className="flex min-w-0 items-center gap-1.5">
          {diagrams.length > 1 ? (
            <select
              aria-label={t.flowchartSelectScope}
              value={activeDiagram.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="stripe-btn-secondary h-7 max-w-[200px] truncate rounded px-2 font-mono text-[11px] font-medium outline-none"
            >
              {diagrams.map((d) => (
                <option key={d.id} value={d.id} className="dark:bg-[#0A2540]">
                  {d.kind === 'main' ? `${t.flowchartMain}: ${d.title}` : d.signature ?? d.title}
                </option>
              ))}
            </select>
          ) : (
            <span className="truncate font-mono text-[11px] font-semibold text-[#0A2540] dark:text-white">
              {activeDiagram.title}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {/* Zoom controls */}
          <div className="flex items-center divide-x divide-[#E3E8EE] overflow-hidden rounded border border-[#E3E8EE] bg-white dark:divide-white/10 dark:border-white/15 dark:bg-[#0A2540]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.15).toFixed(2))))}
              title={t.flowchartZoomOut}
              className="inline-flex h-6 w-6 items-center justify-center text-[#425466] hover:bg-[#F6F9FC] dark:text-[#ADBDCC] dark:hover:bg-white/10"
            >
              <ZoomOut className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              title={t.flowchartZoomReset}
              className="h-6 px-1.5 font-mono text-[10px] tabular-nums text-[#0A2540] hover:bg-[#F6F9FC] dark:text-white dark:hover:bg-white/10"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              title={t.flowchartZoomIn}
              className="inline-flex h-6 w-6 items-center justify-center text-[#425466] hover:bg-[#F6F9FC] dark:text-[#ADBDCC] dark:hover:bg-white/10"
            >
              <ZoomIn className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handleFit}
              title={t.flowchartFit}
              className="inline-flex h-6 w-6 items-center justify-center text-[#425466] hover:bg-[#F6F9FC] dark:text-[#ADBDCC] dark:hover:bg-white/10"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadSvg}
            title={t.flowchartExportSvg}
            className="stripe-btn-secondary inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium"
          >
            <Download className="h-3 w-3 opacity-75" />
            <span>SVG</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            title={t.flowchartExportPng}
            className="stripe-btn-secondary inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium"
          >
            <ImageIcon className="h-3 w-3 opacity-75" />
            <span>PNG</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyMermaid()}
            title={t.flowchartCopyMermaid}
            className="stripe-btn-secondary inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium"
          >
            {copiedMermaid ? (
              <Check className="h-3 w-3 text-[#0E9F6E]" />
            ) : (
              <Copy className="h-3 w-3 opacity-75" />
            )}
            <span className="hidden sm:inline">
              {copiedMermaid ? t.copiedBtn : 'Mermaid'}
            </span>
          </button>
        </div>
      </div>

      {/* Scrollable & Draggable Flowchart Canvas */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`min-h-0 flex-1 overflow-auto overscroll-contain bg-white dark:bg-[#06182C] ${
          isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
        }`}
      >
        <div
          className="flex min-h-full min-w-full items-start justify-center p-2"
          style={{
            minWidth: activeDiagram.width * zoom + 16,
          }}
        >
          <svg
            ref={svgRef}
            width={Math.round(activeDiagram.width * zoom)}
            height={Math.round(activeDiagram.height * zoom)}
            viewBox={`0 0 ${activeDiagram.width} ${activeDiagram.height}`}
            className="block shrink-0"
          >
            <defs>
              <marker
                id={markerId}
                viewBox="0 0 10 10"
                refX={8.5}
                refY={5}
                markerWidth={6}
                markerHeight={6}
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={palette.edge} />
              </marker>
            </defs>

            <rect
              x={0}
              y={0}
              width={activeDiagram.width}
              height={activeDiagram.height}
              fill={palette.bg}
            />

            {/* Edges */}
            <g>
              {activeDiagram.edges.map((edge) => {
                const pathD = buildRoundedOrthogonalPath(edge.points, 8)
                return (
                  <g key={edge.id}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={palette.edge}
                      strokeWidth={1.5}
                      strokeDasharray={edge.dashed ? '4 3' : undefined}
                      markerEnd={`url(#${markerId})`}
                    />
                    {edge.label && edge.labelPos && (
                      <g>
                        <rect
                          x={edge.labelPos.x - edge.label.length * 3.4 - 4}
                          y={edge.labelPos.y - 8}
                          width={edge.label.length * 6.8 + 8}
                          height={16}
                          rx={3}
                          fill={palette.edgeLabelBg}
                        />
                        <text
                          x={edge.labelPos.x}
                          y={edge.labelPos.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={palette.edgeLabelText}
                          fontSize={10}
                          fontWeight={600}
                          fontFamily="'Plus Jakarta Sans', sans-serif"
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                )
              })}
            </g>

            {/* Nodes */}
            <g>
              {activeDiagram.nodes.map((node) => (
                <g key={node.id}>{renderNodeShape(node, palette)}</g>
              ))}
            </g>
          </svg>
        </div>
      </div>

      {/* Compact Symbol Legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#E3E8EE] bg-[#F6F9FC] px-3 py-1 text-[10px] text-[#697386] dark:border-white/10 dark:bg-[#06182C] dark:text-[#7C93AB]">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-4 rounded-full bg-[#635BFF]" />
          {t.flowchartLegendTerminator}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-3.5 rounded-[2px] border border-[#CBD5E1] bg-[#F6F9FC] dark:border-[#294D73] dark:bg-[#0D2B4A]" />
          {t.flowchartLegendProcess}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-3.5 -skew-x-12 border border-[#0891B2] bg-[#ECFEFF] dark:border-[#38BDF8] dark:bg-[#09344A]" />
          {t.flowchartLegendIO}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rotate-45 border border-[#D97706] bg-[#FFFBEB] dark:border-[#F59E0B] dark:bg-[#3B280D]" />
          {t.flowchartLegendDecision}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-3.5 border-x-2 border-[#635BFF] bg-[#EEF2FF] dark:border-[#818CF8] dark:bg-[#1E2154]" />
          {t.flowchartLegendSubprogram}
        </span>
      </div>
    </div>
  )
}
