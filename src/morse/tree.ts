import { MORSE } from './codes'

// SVG canvas — portrait, matching the physical card aspect.
export const VIEW_W = 500
export const VIEW_H = 580

const DX_SPINE = 66
const DY_OFF = 130
// First-level off-spine sibling offset (e.g., K vs D under N).
const SUBTREE_RANGE = 22
// Mild decay (1.5) matches the reference where dash children spread far
// outward (Y, B) while dot children stay close to the parent's column (C, X).
const SUBTREE_DECAY = 1.5
const TOP_Y = 110
const ANTENNA_Y = 38
// Asymmetric: 3 letters left of antenna (T-M-O), 4 right (E-I-S-H).
const CENTER_X = 220

export type LayoutNode = {
  letter: string
  code: string
  x: number
  y: number
  depth: number
}

export type LayoutEdge = {
  fromCode: string
  toCode: string
  symbol: '.' | '-'
  fx: number
  fy: number
  tx: number
  ty: number
}

export const ROOT_POS = { x: CENTER_X, y: TOP_Y }
export const ANTENNA_POS = { x: CENTER_X, y: ANTENNA_Y }

const positionFor = (code: string): { x: number; y: number } => {
  const firstSym = code[0]
  let spineLength = 1
  while (spineLength < code.length && code[spineLength] === firstSym) {
    spineLength++
  }
  const spineDir = firstSym === '-' ? -1 : 1
  const spineX = CENTER_X + spineDir * spineLength * DX_SPINE
  if (spineLength === code.length) return { x: spineX, y: TOP_Y }
  const branch = code.substring(spineLength)
  let offX = 0
  let levelRange = SUBTREE_RANGE
  for (let k = 1; k < branch.length; k++) {
    offX += (branch[k] === '-' ? -1 : 1) * levelRange
    levelRange /= SUBTREE_DECAY
  }
  return { x: spineX + offX, y: TOP_Y + branch.length * DY_OFF }
}

export const buildLayout = () => {
  const nodes: LayoutNode[] = []
  const byCode = new Map<string, { x: number; y: number }>()
  byCode.set('', ROOT_POS)

  for (const [letter, code] of Object.entries(MORSE)) {
    if (!/^[A-Z]$/.test(letter)) continue
    if (code.length > 4) continue
    const pos = positionFor(code)
    nodes.push({ letter, code, x: pos.x, y: pos.y, depth: code.length })
    byCode.set(code, pos)
  }

  const edges: LayoutEdge[] = []
  for (const n of nodes) {
    const parentCode = n.code.substring(0, n.code.length - 1)
    const parentPos = byCode.get(parentCode) ?? ROOT_POS
    edges.push({
      fromCode: parentCode,
      toCode: n.code,
      symbol: n.code[n.code.length - 1] as '.' | '-',
      fx: parentPos.x,
      fy: parentPos.y,
      tx: n.x,
      ty: n.y,
    })
  }
  return { nodes, edges }
}

export const prefixCodes = (input: string): Set<string> => {
  const out = new Set<string>()
  for (let i = 1; i <= input.length; i++) out.add(input.substring(0, i))
  return out
}
