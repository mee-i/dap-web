// Pure AST-to-Flowchart structured layout engine & Mermaid generator for DAP pseudocode

export type FlowNodeKind =
  | 'terminator'
  | 'process'
  | 'io'
  | 'decision'
  | 'subroutine'
  | 'jump'
  | 'junction'

export interface FlowPoint {
  x: number
  y: number
}

export interface FlowNode {
  id: string
  kind: FlowNodeKind
  label: string
  lines: string[]
  x: number // center X
  y: number // center Y
  width: number
  height: number
}

export interface FlowEdge {
  id: string
  from: string
  to: string
  points: FlowPoint[]
  label?: string
  labelPos?: FlowPoint
  dashed?: boolean
}

export interface FlowchartDiagram {
  id: string
  title: string
  kind: 'main' | 'subprogram'
  signature?: string
  nodes: FlowNode[]
  edges: FlowEdge[]
  width: number
  height: number
  mermaid: string
}

export interface FlowchartLabels {
  start: string
  end: string
  yes: string
  no: string
  emptyProgram: string
}

type AstRecord = Record<string, unknown>

const IO_INPUT_FUNCS = new Set(['read', 'input', 'masukan', 'inputbaris', 'input_baris'])
const IO_OUTPUT_FUNCS = new Set([
  'print',
  'write',
  'output',
  'tulis',
  'outputret',
  'output_ret',
  'printret',
  'print_ret',
])
const BUILTIN_PROCESS_FUNCS = new Set([
  'allocate',
  'alokasi',
  'deallocate',
  'dealokasi',
  'append',
  'panjang',
  'length',
  'len',
  'bulat',
  'round',
  'isnumber',
  'is_number',
  'isstring',
  'is_string',
  'konversikestring',
  'konversi_ke_string',
])

const V_GAP = 26
const V_GAP_BRANCH = 30
const H_GAP = 42
const RAIL_GAP = 32
const CANVAS_PAD = 36

function isRec(val: unknown): val is AstRecord {
  return typeof val === 'object' && val !== null && !Array.isArray(val)
}

function asArray(val: unknown): unknown[] {
  return Array.isArray(val) ? val : []
}

function formatExpr(node: unknown): string {
  if (!isRec(node)) return String(node ?? '')
  const type = String(node.type ?? '')

  switch (type) {
    case 'NumberNode':
    case 'StringNode':
    case 'CharNode':
    case 'BoolNode':
      return String(node.value ?? '')

    case 'NullNode':
      return 'nil'

    case 'VarAccessToken':
    case 'VarAccessNode':
      return String(node.name ?? '')

    case 'BinOpNode': {
      const left = formatExpr(node.left)
      const op = String(node.operator ?? '')
      const right = formatExpr(node.right)
      return `${left} ${op} ${right}`
    }

    case 'UnaryOpNode': {
      const op = String(node.operator ?? '')
      const inner = formatExpr(node.node)
      if (op.toLowerCase() === 'not') return `not ${inner}`
      return `${op}${inner}`
    }

    case 'MemberAccessNode':
      return `${formatExpr(node.object)}.${String(node.member ?? '')}`

    case 'PointerMemberAccessNode':
      return `${formatExpr(node.object)}->${String(node.member ?? '')}`

    case 'ArrayIndexNode':
      return `${formatExpr(node.array)}[${formatExpr(node.index)}]`

    case 'CallNode': {
      const callee = formatExpr(node.call)
      const args = asArray(node.args).map(formatExpr).join(', ')
      return `${callee}(${args})`
    }

    case 'ListNode': {
      const items = asArray(node.program).map(formatExpr)
      return `[${items.join(', ')}]`
    }

    case 'VarAssignNode':
      return `${String(node.name ?? '')} <- ${formatExpr(node.value)}`

    case 'MemberAssignNode':
      return `${formatExpr(node.target)} <- ${formatExpr(node.value)}`

    case 'PointerMemberAssignNode':
      return `${formatExpr(node.target)} <- ${formatExpr(node.value)}`

    case 'ArrayAssignNode':
      return `${formatExpr(node.target)} <- ${formatExpr(node.value)}`

    default:
      if (typeof node.name === 'string') return node.name
      if (typeof node.value === 'string' || typeof node.value === 'number') return String(node.value)
      return type || '?'
  }
}

function wrapText(text: string, maxChars: number, maxLines = 3): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return ['—']
  if (clean.length <= maxChars) return [clean]

  const words = clean.split(' ')
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    if (!current) {
      if (word.length > maxChars) {
        current = word.slice(0, maxChars - 1) + '…'
      } else {
        current = word
      }
      continue
    }

    if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`
    } else {
      lines.push(current)
      if (lines.length >= maxLines - 1) {
        const rest = words.slice(words.indexOf(word)).join(' ')
        current = rest.length > maxChars ? `${rest.slice(0, maxChars - 1)}…` : rest
        break
      }
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word
    }
  }

  if (current) lines.push(current)
  return lines.slice(0, maxLines)
}

interface LayoutBox {
  entryId: string
  exitId: string
  entryX: number
  entryY: number
  exitX: number
  exitY: number
  minX: number
  maxX: number
  height: number
  exitsNormally: boolean
  nodes: FlowNode[]
  edges: FlowEdge[]
}

class LayoutBuilder {
  private nodeCounter = 0
  private edgeCounter = 0
  private labels: FlowchartLabels

  constructor(labels: FlowchartLabels) {
    this.labels = labels
  }

  private nextNodeId(): string {
    return `n${++this.nodeCounter}`
  }

  private nextEdgeId(): string {
    return `e${++this.edgeCounter}`
  }

  private shiftBox(box: LayoutBox, dx: number, dy: number): LayoutBox {
    return {
      entryId: box.entryId,
      exitId: box.exitId,
      entryX: box.entryX + dx,
      entryY: box.entryY + dy,
      exitX: box.exitX + dx,
      exitY: box.exitY + dy,
      minX: box.minX + dx,
      maxX: box.maxX + dx,
      height: box.height,
      exitsNormally: box.exitsNormally,
      nodes: box.nodes.map((n) => ({ ...n, x: n.x + dx, y: n.y + dy })),
      edges: box.edges.map((e) => ({
        ...e,
        points: e.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
        labelPos: e.labelPos ? { x: e.labelPos.x + dx, y: e.labelPos.y + dy } : undefined,
      })),
    }
  }

  makeSingleNode(kind: FlowNodeKind, label: string, exitsNormally = true): LayoutBox {
    const id = this.nextNodeId()

    if (kind === 'junction') {
      const size = 8
      const node: FlowNode = {
        id,
        kind,
        label: '',
        lines: [],
        x: 0,
        y: size / 2,
        width: size,
        height: size,
      }
      return {
        entryId: id,
        exitId: id,
        entryX: 0,
        entryY: 0,
        exitX: 0,
        exitY: size,
        minX: -size / 2,
        maxX: size / 2,
        height: size,
        exitsNormally: true,
        nodes: [node],
        edges: [],
      }
    }

    const maxChars = kind === 'decision' ? 20 : 26
    const lines = wrapText(label, maxChars, kind === 'decision' ? 2 : 3)
    const longest = Math.max(...lines.map((l) => l.length), 6)

    let width: number
    let height: number

    if (kind === 'decision') {
      width = Math.max(144, Math.min(248, longest * 8.2 + 56))
      height = Math.max(66, lines.length * 16 + 44)
    } else if (kind === 'terminator') {
      width = Math.max(132, Math.min(240, longest * 7.8 + 44))
      height = Math.max(40, lines.length * 16 + 20)
    } else if (kind === 'io') {
      width = Math.max(146, Math.min(256, longest * 7.6 + 52))
      height = Math.max(42, lines.length * 16 + 22)
    } else if (kind === 'subroutine') {
      width = Math.max(146, Math.min(252, longest * 7.6 + 52))
      height = Math.max(42, lines.length * 16 + 22)
    } else if (kind === 'jump') {
      width = Math.max(118, Math.min(230, longest * 7.6 + 38))
      height = Math.max(36, lines.length * 15 + 18)
    } else {
      width = Math.max(136, Math.min(248, longest * 7.6 + 36))
      height = Math.max(40, lines.length * 16 + 20)
    }

    const node: FlowNode = {
      id,
      kind,
      label,
      lines,
      x: 0,
      y: height / 2,
      width,
      height,
    }

    return {
      entryId: id,
      exitId: id,
      entryX: 0,
      entryY: 0,
      exitX: 0,
      exitY: height,
      minX: -width / 2,
      maxX: width / 2,
      height,
      exitsNormally,
      nodes: [node],
      edges: [],
    }
  }

  private connectVertical(
    fromId: string,
    fromX: number,
    fromY: number,
    toId: string,
    toX: number,
    toY: number,
    label?: string,
  ): FlowEdge {
    const points: FlowPoint[] =
      Math.abs(fromX - toX) < 0.5
        ? [
            { x: fromX, y: fromY },
            { x: toX, y: toY },
          ]
        : [
            { x: fromX, y: fromY },
            { x: fromX, y: (fromY + toY) / 2 },
            { x: toX, y: (fromY + toY) / 2 },
            { x: toX, y: toY },
          ]
    return {
      id: this.nextEdgeId(),
      from: fromId,
      to: toId,
      points,
      label,
      labelPos: label ? { x: fromX + 16, y: (fromY + toY) / 2 } : undefined,
    }
  }

  buildSequence(stmts: unknown[]): LayoutBox | null {
    const boxes: LayoutBox[] = []
    for (const stmt of stmts) {
      const built = this.buildStatement(stmt)
      if (built) boxes.push(built)
    }
    if (boxes.length === 0) return null
    if (boxes.length === 1) return boxes[0]

    const nodes: FlowNode[] = []
    const edges: FlowEdge[] = []
    let curY = 0
    let minX = Infinity
    let maxX = -Infinity
    let prevShifted: LayoutBox | null = null
    let firstShifted: LayoutBox | null = null

    for (const box of boxes) {
      const shifted = this.shiftBox(box, 0, curY)
      if (!firstShifted) firstShifted = shifted
      nodes.push(...shifted.nodes)
      edges.push(...shifted.edges)

      if (prevShifted && prevShifted.exitsNormally) {
        edges.push(
          this.connectVertical(
            prevShifted.exitId,
            prevShifted.exitX,
            prevShifted.exitY,
            shifted.entryId,
            shifted.entryX,
            shifted.entryY,
          ),
        )
      }

      minX = Math.min(minX, shifted.minX)
      maxX = Math.max(maxX, shifted.maxX)
      curY += shifted.height + V_GAP
      prevShifted = shifted
    }

    const last = prevShifted!
    const first = firstShifted!
    return {
      entryId: first.entryId,
      exitId: last.exitId,
      entryX: first.entryX,
      entryY: first.entryY,
      exitX: last.exitX,
      exitY: last.exitY,
      minX,
      maxX,
      height: curY - V_GAP,
      exitsNormally: last.exitsNormally,
      nodes,
      edges,
    }
  }

  private extractBodyStmts(body: unknown): unknown[] {
    if (!body) return []
    if (Array.isArray(body)) return body
    if (isRec(body)) {
      if (body.type === 'ListNode' && Array.isArray(body.program)) {
        return body.program
      }
      return [body]
    }
    return []
  }

  private buildBinaryDecision(
    conditionText: string,
    trueBox: LayoutBox | null,
    falseBox: LayoutBox | null,
  ): LayoutBox {
    const decisionBox = this.makeSingleNode('decision', `${conditionText}?`)
    const dNode = decisionBox.nodes[0]
    const dw = dNode.width
    const dh = dNode.height
    const dCenterY = dh / 2

    const nodes: FlowNode[] = [...decisionBox.nodes]
    const edges: FlowEdge[] = []

    const branchTop = dh + V_GAP_BRANCH
    const actualTrue = trueBox ?? this.makeSingleNode('process', '—')
    const shiftedTrue = this.shiftBox(actualTrue, 0, branchTop)
    nodes.push(...shiftedTrue.nodes)
    edges.push(...shiftedTrue.edges)

    // True edge: diamond bottom -> trueBox top
    edges.push({
      id: this.nextEdgeId(),
      from: dNode.id,
      to: shiftedTrue.entryId,
      points: [
        { x: 0, y: dh },
        { x: shiftedTrue.entryX, y: shiftedTrue.entryY },
      ],
      label: this.labels.yes,
      labelPos: { x: 18, y: dh + V_GAP_BRANCH / 2 },
    })

    let minX = Math.min(-dw / 2, shiftedTrue.minX)
    let maxX = Math.max(dw / 2, shiftedTrue.maxX)

    let mergeY: number
    let shiftedFalse: LayoutBox | null = null
    let bypassRailX = 0

    if (falseBox) {
      const rightStart = Math.max(dw / 2, shiftedTrue.maxX) + H_GAP
      const falseShiftX = rightStart - falseBox.minX
      shiftedFalse = this.shiftBox(falseBox, falseShiftX, branchTop)
      nodes.push(...shiftedFalse.nodes)
      edges.push(...shiftedFalse.edges)

      // False edge: diamond right -> right -> down to falseBox top
      edges.push({
        id: this.nextEdgeId(),
        from: dNode.id,
        to: shiftedFalse.entryId,
        points: [
          { x: dw / 2, y: dCenterY },
          { x: shiftedFalse.entryX, y: dCenterY },
          { x: shiftedFalse.entryX, y: shiftedFalse.entryY },
        ],
        label: this.labels.no,
        labelPos: { x: (dw / 2 + shiftedFalse.entryX) / 2, y: dCenterY - 10 },
      })

      minX = Math.min(minX, shiftedFalse.minX)
      maxX = Math.max(maxX, shiftedFalse.maxX)
      mergeY = Math.max(shiftedTrue.exitY, shiftedFalse.exitY) + V_GAP
    } else {
      bypassRailX = Math.max(dw / 2, shiftedTrue.maxX) + RAIL_GAP
      maxX = Math.max(maxX, bypassRailX + 10)
      mergeY = shiftedTrue.exitY + V_GAP
    }

    const junctionBox = this.shiftBox(this.makeSingleNode('junction', ''), 0, mergeY - 4)
    const jNode = junctionBox.nodes[0]
    nodes.push(jNode)

    const bothReturned = Boolean(
      shiftedFalse && !shiftedTrue.exitsNormally && !shiftedFalse.exitsNormally,
    )

    if (shiftedTrue.exitsNormally || bothReturned) {
      const edge = this.connectVertical(
        shiftedTrue.exitId,
        shiftedTrue.exitX,
        shiftedTrue.exitY,
        jNode.id,
        0,
        mergeY - 4,
      )
      if (!shiftedTrue.exitsNormally) edge.dashed = true
      edges.push(edge)
    }

    if (shiftedFalse) {
      if (shiftedFalse.exitsNormally || bothReturned) {
        edges.push({
          id: this.nextEdgeId(),
          from: shiftedFalse.exitId,
          to: jNode.id,
          points: [
            { x: shiftedFalse.exitX, y: shiftedFalse.exitY },
            { x: shiftedFalse.exitX, y: mergeY },
            { x: 4, y: mergeY },
          ],
          dashed: !shiftedFalse.exitsNormally,
        })
      }
    } else {
      // Bypass false rail straight into junction
      edges.push({
        id: this.nextEdgeId(),
        from: dNode.id,
        to: jNode.id,
        points: [
          { x: dw / 2, y: dCenterY },
          { x: bypassRailX, y: dCenterY },
          { x: bypassRailX, y: mergeY },
          { x: 4, y: mergeY },
        ],
        label: this.labels.no,
        labelPos: { x: (dw / 2 + bypassRailX) / 2, y: dCenterY - 10 },
      })
    }

    const exitsNormally = !shiftedFalse || shiftedTrue.exitsNormally || shiftedFalse.exitsNormally

    return {
      entryId: dNode.id,
      exitId: jNode.id,
      entryX: 0,
      entryY: 0,
      exitX: 0,
      exitY: mergeY + 4,
      minX,
      maxX,
      height: mergeY + 4,
      exitsNormally,
      nodes,
      edges,
    }
  }

  private buildIfChain(cases: AstRecord[], elseBody: unknown): LayoutBox | null {
    if (cases.length === 0) {
      return this.buildSequence(this.extractBodyStmts(elseBody))
    }
    const [first, ...rest] = cases
    const condText = formatExpr(first.condition)
    const trueBox = this.buildSequence(this.extractBodyStmts(first.body))
    const falseBox =
      rest.length > 0
        ? this.buildIfChain(rest, elseBody)
        : elseBody
          ? this.buildSequence(this.extractBodyStmts(elseBody))
          : null

    return this.buildBinaryDecision(condText, trueBox, falseBox)
  }

  private buildWhileLoop(condText: string, bodyBox: LayoutBox | null): LayoutBox {
    const decisionBox = this.makeSingleNode('decision', `${condText}?`)
    const dNode = decisionBox.nodes[0]
    const dw = dNode.width
    const dh = dNode.height
    const dCenterY = dh / 2

    const nodes: FlowNode[] = [...decisionBox.nodes]
    const edges: FlowEdge[] = []

    const bodyTop = dh + V_GAP_BRANCH
    const actualBody = bodyBox ?? this.makeSingleNode('process', '—')
    const shiftedBody = this.shiftBox(actualBody, 0, bodyTop)
    nodes.push(...shiftedBody.nodes)
    edges.push(...shiftedBody.edges)

    // True edge: diamond bottom -> body top
    edges.push({
      id: this.nextEdgeId(),
      from: dNode.id,
      to: shiftedBody.entryId,
      points: [
        { x: 0, y: dh },
        { x: shiftedBody.entryX, y: shiftedBody.entryY },
      ],
      label: this.labels.yes,
      labelPos: { x: 18, y: dh + V_GAP_BRANCH / 2 },
    })

    const leftRailX = Math.min(-dw / 2, shiftedBody.minX) - RAIL_GAP
    const rightRailX = Math.max(dw / 2, shiftedBody.maxX) + RAIL_GAP
    const loopBackY = shiftedBody.exitY + 20
    const exitY = loopBackY + 24

    // Back-edge along left rail
    if (shiftedBody.exitsNormally) {
      edges.push({
        id: this.nextEdgeId(),
        from: shiftedBody.exitId,
        to: dNode.id,
        points: [
          { x: shiftedBody.exitX, y: shiftedBody.exitY },
          { x: shiftedBody.exitX, y: loopBackY },
          { x: leftRailX, y: loopBackY },
          { x: leftRailX, y: dCenterY },
          { x: -dw / 2, y: dCenterY },
        ],
      })
    }

    // False exit rail along right side to bottom junction
    const junctionBox = this.shiftBox(this.makeSingleNode('junction', ''), 0, exitY - 4)
    const jNode = junctionBox.nodes[0]
    nodes.push(jNode)

    edges.push({
      id: this.nextEdgeId(),
      from: dNode.id,
      to: jNode.id,
      points: [
        { x: dw / 2, y: dCenterY },
        { x: rightRailX, y: dCenterY },
        { x: rightRailX, y: exitY },
        { x: 4, y: exitY },
      ],
      label: this.labels.no,
      labelPos: { x: (dw / 2 + rightRailX) / 2, y: dCenterY - 10 },
    })

    return {
      entryId: dNode.id,
      exitId: jNode.id,
      entryX: 0,
      entryY: 0,
      exitX: 0,
      exitY: exitY + 4,
      minX: leftRailX - 10,
      maxX: rightRailX + 10,
      height: exitY + 4,
      exitsNormally: true,
      nodes,
      edges,
    }
  }

  private buildRepeatLoop(condText: string, bodyBox: LayoutBox | null): LayoutBox {
    const entryJunction = this.makeSingleNode('junction', '')
    const jTop = entryJunction.nodes[0]
    const nodes: FlowNode[] = [jTop]
    const edges: FlowEdge[] = []

    const actualBody = bodyBox ?? this.makeSingleNode('process', '—')
    const bodyTop = entryJunction.height + 18
    const shiftedBody = this.shiftBox(actualBody, 0, bodyTop)
    nodes.push(...shiftedBody.nodes)
    edges.push(...shiftedBody.edges)

    edges.push(
      this.connectVertical(
        jTop.id,
        0,
        entryJunction.exitY,
        shiftedBody.entryId,
        shiftedBody.entryX,
        shiftedBody.entryY,
      ),
    )

    const decisionBox = this.makeSingleNode('decision', `${condText}?`)
    const decisionTop = shiftedBody.exitY + V_GAP
    const shiftedDecision = this.shiftBox(decisionBox, 0, decisionTop)
    const dNode = shiftedDecision.nodes[0]
    nodes.push(dNode)

    if (shiftedBody.exitsNormally) {
      edges.push(
        this.connectVertical(
          shiftedBody.exitId,
          shiftedBody.exitX,
          shiftedBody.exitY,
          dNode.id,
          shiftedDecision.entryX,
          shiftedDecision.entryY,
        ),
      )
    }

    const leftRailX = Math.min(-dNode.width / 2, shiftedBody.minX) - RAIL_GAP
    // False loops back up to top junction
    edges.push({
      id: this.nextEdgeId(),
      from: dNode.id,
      to: jTop.id,
      points: [
        { x: -dNode.width / 2, y: dNode.y },
        { x: leftRailX, y: dNode.y },
        { x: leftRailX, y: jTop.y },
        { x: -4, y: jTop.y },
      ],
      label: this.labels.no,
      labelPos: { x: (-dNode.width / 2 + leftRailX) / 2, y: dNode.y - 10 },
    })

    // True exits downward via bottom junction so the Yes label is clearly visible
    const exitY = shiftedDecision.exitY + V_GAP_BRANCH
    const exitJunction = this.shiftBox(this.makeSingleNode('junction', ''), 0, exitY - 4)
    const jBottom = exitJunction.nodes[0]
    nodes.push(jBottom)

    edges.push({
      id: this.nextEdgeId(),
      from: dNode.id,
      to: jBottom.id,
      points: [
        { x: 0, y: shiftedDecision.exitY },
        { x: 0, y: exitY - 4 },
      ],
      label: this.labels.yes,
      labelPos: { x: 18, y: shiftedDecision.exitY + V_GAP_BRANCH / 2 },
    })

    return {
      entryId: jTop.id,
      exitId: jBottom.id,
      entryX: 0,
      entryY: 0,
      exitX: 0,
      exitY: exitY + 4,
      minX: leftRailX - 10,
      maxX: Math.max(dNode.width / 2, shiftedBody.maxX),
      height: exitY + 4,
      exitsNormally: true,
      nodes,
      edges,
    }
  }

  private buildForLoop(node: AstRecord): LayoutBox {
    const varName = String(node.var_name ?? 'i')
    const startExpr = formatExpr(node.start)
    const endExpr = formatExpr(node.end)
    const isDown = Boolean(node.is_down)
    const hasCustomStep = isRec(node.step) && node.step.type !== 'NullNode'
    const stepExpr = hasCustomStep ? formatExpr(node.step) : '1'

    const initBox = this.makeSingleNode('process', `${varName} <- ${startExpr}`)
    const condText = `${varName} ${isDown ? '>=' : '<='} ${endExpr}`
    const stepBox = this.makeSingleNode(
      'process',
      `${varName} <- ${varName} ${isDown ? '-' : '+'} ${stepExpr}`,
    )

    const bodyStmts = this.extractBodyStmts(node.body)
    const bodyInner = this.buildSequence(bodyStmts)
    const loopBody = bodyInner ? this.combineTwo(bodyInner, stepBox) : stepBox
    const whileBox = this.buildWhileLoop(condText, loopBody)

    return this.combineTwo(initBox, whileBox)
  }

  private combineTwo(first: LayoutBox, second: LayoutBox): LayoutBox {
    const dy = first.height + V_GAP
    const shiftedSecond = this.shiftBox(second, 0, dy)
    const edges = [...first.edges, ...shiftedSecond.edges]
    if (first.exitsNormally) {
      edges.push(
        this.connectVertical(
          first.exitId,
          first.exitX,
          first.exitY,
          shiftedSecond.entryId,
          shiftedSecond.entryX,
          shiftedSecond.entryY,
        ),
      )
    }
    return {
      entryId: first.entryId,
      exitId: shiftedSecond.exitId,
      entryX: first.entryX,
      entryY: first.entryY,
      exitX: shiftedSecond.exitX,
      exitY: shiftedSecond.exitY,
      minX: Math.min(first.minX, shiftedSecond.minX),
      maxX: Math.max(first.maxX, shiftedSecond.maxX),
      height: dy + shiftedSecond.height,
      exitsNormally: shiftedSecond.exitsNormally,
      nodes: [...first.nodes, ...shiftedSecond.nodes],
      edges,
    }
  }

  buildStatement(node: unknown): LayoutBox | null {
    if (!isRec(node)) return null
    const type = String(node.type ?? '')

    switch (type) {
      case 'DictionaryNode':
      case 'VarDeclNode':
      case 'TypeAliasNode':
      case 'FuncNode':
      case 'NullNode':
        return null

      case 'ListNode':
        return this.buildSequence(asArray(node.program))

      case 'VarAssignNode':
      case 'MemberAssignNode':
      case 'PointerMemberAssignNode':
      case 'ArrayAssignNode':
        return this.makeSingleNode('process', formatExpr(node))

      case 'CallNode': {
        const callee = formatExpr(node.call)
        const calleeLower = callee.toLowerCase()
        const args = asArray(node.args).map(formatExpr).join(', ')
        if (IO_INPUT_FUNCS.has(calleeLower)) {
          return this.makeSingleNode('io', `Input ${args || callee}`)
        }
        if (IO_OUTPUT_FUNCS.has(calleeLower)) {
          return this.makeSingleNode('io', `Output ${args || '""'}`)
        }
        if (BUILTIN_PROCESS_FUNCS.has(calleeLower)) {
          return this.makeSingleNode('process', `${callee}(${args})`)
        }
        return this.makeSingleNode('subroutine', `${callee}(${args})`)
      }

      case 'IfNode': {
        const cases = asArray(node.cases).filter(isRec)
        const elseCase = isRec(node.else_case) ? node.else_case.body : null
        return this.buildIfChain(cases, elseCase)
      }

      case 'WhileNode': {
        const condText = formatExpr(node.condition)
        const bodyBox = this.buildSequence(this.extractBodyStmts(node.body))
        return this.buildWhileLoop(condText, bodyBox)
      }

      case 'RepeatNode': {
        const condText = formatExpr(node.condition)
        const bodyBox = this.buildSequence(this.extractBodyStmts(node.body))
        return this.buildRepeatLoop(condText, bodyBox)
      }

      case 'ForNode':
        return this.buildForLoop(node)

      case 'DependNode': {
        const target = formatExpr(node.value)
        const rawCases = asArray(node.cases).filter(isRec)
        const syntheticCases: AstRecord[] = rawCases.map((c) => ({
          condition: {
            type: 'BinOpNode',
            left: { type: 'VarAccessToken', name: target },
            operator: '==',
            right: c.value,
          },
          body: c.body,
        }))
        return this.buildIfChain(syntheticCases, node.default_case ?? null)
      }

      case 'ReturnNode': {
        const hasVal = isRec(node.value) && node.value.type !== 'NullNode'
        const text = hasVal ? `return ${formatExpr(node.value)}` : 'return'
        return this.makeSingleNode('jump', text, false)
      }

      case 'BreakNode':
        return this.makeSingleNode('jump', 'break', false)

      case 'ContinueNode':
        return this.makeSingleNode('jump', 'continue', false)

      default:
        return this.makeSingleNode('process', formatExpr(node))
    }
  }

  buildProgramDiagram(
    id: string,
    title: string,
    kind: 'main' | 'subprogram',
    stmts: unknown[],
    signature?: string,
  ): FlowchartDiagram {
    const startBox = this.makeSingleNode(
      'terminator',
      kind === 'main' ? `${this.labels.start} ${title}` : `${this.labels.start} ${signature ?? title}`,
    )
    const endBox = this.makeSingleNode('terminator', this.labels.end)
    const bodyBox = this.buildSequence(stmts)

    let combined: LayoutBox
    if (bodyBox) {
      const startAndBody = this.combineTwo(startBox, bodyBox)
      const dy = startAndBody.height + V_GAP
      const shiftedEnd = this.shiftBox(endBox, 0, dy)
      const edges = [...startAndBody.edges]
      if (startAndBody.exitsNormally) {
        edges.push(
          this.connectVertical(
            startAndBody.exitId,
            startAndBody.exitX,
            startAndBody.exitY,
            shiftedEnd.entryId,
            shiftedEnd.entryX,
            shiftedEnd.entryY,
          ),
        )
      } else {
        // Connect terminal return/merge exit to End with dashed arrow
        const edge = this.connectVertical(
          startAndBody.exitId,
          startAndBody.exitX,
          startAndBody.exitY,
          shiftedEnd.entryId,
          shiftedEnd.entryX,
          shiftedEnd.entryY,
        )
        edge.dashed = true
        edges.push(edge)
      }
      combined = {
        entryId: startAndBody.entryId,
        exitId: shiftedEnd.exitId,
        entryX: startAndBody.entryX,
        entryY: startAndBody.entryY,
        exitX: shiftedEnd.exitX,
        exitY: shiftedEnd.exitY,
        minX: Math.min(startAndBody.minX, shiftedEnd.minX),
        maxX: Math.max(startAndBody.maxX, shiftedEnd.maxX),
        height: dy + shiftedEnd.height,
        exitsNormally: true,
        nodes: [...startAndBody.nodes, ...shiftedEnd.nodes],
        edges,
      }
    } else {
      const emptyBox = this.makeSingleNode('process', this.labels.emptyProgram)
      combined = this.combineTwo(this.combineTwo(startBox, emptyBox), endBox)
    }

    const offsetX = -combined.minX + CANVAS_PAD
    const offsetY = CANVAS_PAD
    const normalized = this.shiftBox(combined, offsetX, offsetY)

    const width = Math.ceil(combined.maxX - combined.minX + CANVAS_PAD * 2)
    const height = Math.ceil(combined.height + CANVAS_PAD * 2)

    const mermaid = toMermaid(normalized.nodes, normalized.edges)

    return {
      id,
      title,
      kind,
      signature,
      nodes: normalized.nodes,
      edges: normalized.edges,
      width,
      height,
      mermaid,
    }
  }
}

function escapeMermaid(text: string): string {
  return text.replace(/"/g, "'").replace(/\n/g, ' ')
}

function toMermaid(nodes: FlowNode[], edges: FlowEdge[]): string {
  const lines: string[] = ['flowchart TD']
  const nodeMap = new Map(nodes.map((n) => [n.id, n]))

  for (const n of nodes) {
    if (n.kind === 'junction') {
      lines.push(`    ${n.id}(( ))`)
      continue
    }
    const safe = escapeMermaid(n.label)
    switch (n.kind) {
      case 'terminator':
        lines.push(`    ${n.id}(["${safe}"])`)
        break
      case 'io':
        lines.push(`    ${n.id}[/"${safe}"/]`)
        break
      case 'decision':
        lines.push(`    ${n.id}{"${safe}"}`)
        break
      case 'subroutine':
        lines.push(`    ${n.id}[["${safe}"]]`)
        break
      case 'jump':
        lines.push(`    ${n.id}(("${safe}"))`)
        break
      default:
        lines.push(`    ${n.id}["${safe}"]`)
        break
    }
  }

  for (const e of edges) {
    if (!nodeMap.has(e.from) || !nodeMap.has(e.to)) continue
    const arrow = e.dashed ? '-.->' : '-->'
    if (e.label) {
      lines.push(`    ${e.from} ${arrow}|"${escapeMermaid(e.label)}"| ${e.to}`)
    } else {
      lines.push(`    ${e.from} ${arrow} ${e.to}`)
    }
  }

  return lines.join('\n')
}

export function buildFlowchartsFromAst(
  ast: unknown,
  programName: string,
  labels: FlowchartLabels,
): FlowchartDiagram[] {
  if (!isRec(ast) || ast.type !== 'ListNode' || !Array.isArray(ast.program)) {
    return []
  }

  const rootItems = ast.program
  const mainStmts: unknown[] = []
  const subprograms: AstRecord[] = []

  for (const item of rootItems) {
    if (isRec(item) && item.type === 'DictionaryNode') {
      for (const v of asArray(item.variables)) {
        if (isRec(v) && v.type === 'FuncNode') {
          subprograms.push(v)
        }
      }
    } else if (isRec(item) && item.type === 'FuncNode') {
      subprograms.push(item)
    } else {
      mainStmts.push(item)
    }
  }

  const diagrams: FlowchartDiagram[] = []
  const mainTitle = programName && programName !== '<program>' ? programName : 'Program'
  const mainBuilder = new LayoutBuilder(labels)
  diagrams.push(mainBuilder.buildProgramDiagram('main', mainTitle, 'main', mainStmts))

  subprograms.forEach((fn, idx) => {
    const fnName = String(fn.name ?? `sub_${idx + 1}`)
    const args = asArray(fn.args).map(String).join(', ')
    const signature = `${fnName}(${args})`
    const bodyStmts =
      isRec(fn.body) && fn.body.type === 'ListNode' && Array.isArray(fn.body.program)
        ? fn.body.program
        : fn.body
          ? [fn.body]
          : []
    const fnBuilder = new LayoutBuilder(labels)
    diagrams.push(
      fnBuilder.buildProgramDiagram(`fn-${idx}-${fnName}`, fnName, 'subprogram', bodyStmts, signature),
    )
  })

  return diagrams
}
