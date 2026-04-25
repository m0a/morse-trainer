import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useTrainer } from '../state/useTrainer'
import {
  ANTENNA_POS,
  buildLayout,
  prefixCodes,
  ROOT_POS,
  VIEW_H,
  VIEW_W,
  type LayoutEdge,
  type LayoutNode,
} from '../morse/tree'
import { codeOf } from '../morse/codes'
import { totalLessons } from '../morse/curriculum'
import { KeyButton } from './KeyButton'
import { SettingsSheet } from './SettingsSheet'
import { playCode } from '../audio/tone'

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const TILT_PER_PX = 0.32
const MAX_TILT = 24
const DRAG_THRESHOLD_PX = 6

type LightColor = 'nav' | 'correct' | 'wrong' | 'hint'

const LIGHT: Record<LightColor, string> = {
  nav: '#5edfff',
  correct: '#6ee7a8',
  wrong: '#ff7a7a',
  hint: '#ffd84d',
}

// Edge-shape sizes — small icons sitting on the connector lines.
const CIRCLE_R = 5
const RECT_W = 11
const RECT_H = 6.5

const Bulb = ({ x, y, lit, r = CIRCLE_R }: { x: number; y: number; lit: LightColor | null; r?: number }) => {
  if (!lit) {
    return <circle cx={x} cy={y} r={r} fill="#0a1428" stroke="#e8f4ff" strokeWidth={1.4} />
  }
  return (
    <g filter={`url(#glow-${lit})`}>
      <circle cx={x} cy={y} r={r} fill={`url(#sphere-${lit})`} />
      <circle cx={x} cy={y} r={r} fill="none" stroke="rgba(0,0,0,0.5)" strokeWidth={0.6} />
      <ellipse
        cx={x - r * 0.32}
        cy={y - r * 0.42}
        rx={r * 0.45}
        ry={r * 0.18}
        fill="#ffffff"
        opacity={0.55}
        transform={`rotate(-30 ${x - r * 0.32} ${y - r * 0.42})`}
      />
      <circle cx={x - r * 0.42} cy={y - r * 0.52} r={r * 0.13} fill="#ffffff" />
    </g>
  )
}

const Tube = ({ x, y, lit, w = RECT_W, h = RECT_H }: {
  x: number; y: number; lit: LightColor | null; w?: number; h?: number
}) => {
  if (!lit) {
    return (
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={h / 2}
        fill="#0a1428"
        stroke="#e8f4ff"
        strokeWidth={1.4}
      />
    )
  }
  return (
    <g filter={`url(#glow-${lit})`}>
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={h / 2}
        fill={`url(#tube-${lit})`}
      />
      <rect
        x={x - w / 2 + 3}
        y={y - 1.2}
        width={w - 6}
        height={2.4}
        rx={1.2}
        fill={`url(#filament-${lit})`}
      />
      <rect
        x={x - w / 2 + 4}
        y={y - h / 2 + 1.2}
        width={w - 8}
        height={h * 0.32}
        rx={h * 0.16}
        fill="#ffffff"
        opacity={0.4}
      />
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={h / 2}
        fill="none"
        stroke="rgba(0,0,0,0.5)"
        strokeWidth={0.6}
      />
    </g>
  )
}

// Build SVG path d-string + shape position for an edge.
// Three cases: pure horizontal (spine), pure vertical (first off-spine step),
// and L-shape (deeper off-spine). Symbol shape is placed close to the L-corner
// (not at midpoint) so it doesn't collide with the child letter label.
const buildEdge = (e: LayoutEdge): { path: string; sx: number; sy: number } => {
  const GAP_PARENT = 9
  const GAP_CHILD = 9
  if (e.fy === e.ty) {
    // Horizontal spine edge — shape at midpoint
    const dir = e.tx > e.fx ? 1 : -1
    return {
      path: `M ${e.fx + dir * GAP_PARENT} ${e.fy} L ${e.tx - dir * GAP_CHILD} ${e.ty}`,
      sx: (e.fx + e.tx) / 2,
      sy: e.fy,
    }
  }
  if (e.fx === e.tx) {
    // Vertical only — shape near upper part to leave room for child label
    return {
      path: `M ${e.fx} ${e.fy + GAP_PARENT} L ${e.tx} ${e.ty - GAP_CHILD}`,
      sx: e.fx,
      sy: e.fy + (e.ty - e.fy) * 0.45,
    }
  }
  // L-shape: shape at midpoint of the horizontal segment.
  const dirX = e.tx > e.fx ? 1 : -1
  return {
    path: `M ${e.fx} ${e.fy + GAP_PARENT} L ${e.fx} ${e.ty} L ${e.tx - dirX * GAP_CHILD} ${e.ty}`,
    sx: (e.fx + e.tx) / 2,
    sy: e.ty,
  }
}

export const MorseGadget = () => {
  const t = useTrainer()
  const layout = useMemo(() => buildLayout(), [])
  const [settingsOpen, setSettingsOpen] = useState(false)

  // 3D tilt
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 })
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<{ px: number; py: number; rx0: number; ry0: number; moved: boolean } | null>(null)
  const wasDraggedRef = useRef(false)

  // Tap-to-hear
  const [hint, setHint] = useState<LayoutNode | null>(null)
  const playingRef = useRef<{ aborted: boolean } | null>(null)
  useEffect(() => {
    if (!hint) return
    const id = setTimeout(() => setHint(null), 1800)
    return () => clearTimeout(id)
  }, [hint])

  const handleNodeTap = async (n: LayoutNode) => {
    if (wasDraggedRef.current) {
      wasDraggedRef.current = false
      return
    }
    setHint(n)
    if (playingRef.current) playingRef.current.aborted = true
    const sig = { aborted: false }
    playingRef.current = sig
    await playCode(n.code, t.settings.ditMs, t.settings.freq, t.settings.volume, sig)
  }

  // Lit codes derived from input + verdict, or from hint.
  const litMap = useMemo(() => {
    const map = new Map<string, LightColor>()
    const code = t.input.join('')
    if (code.length > 0) {
      const color: LightColor =
        t.verdict === 'correct' ? 'correct' : t.verdict === 'wrong' ? 'wrong' : 'nav'
      for (const c of prefixCodes(code)) map.set(c, color)
    } else if (hint) {
      for (const c of prefixCodes(hint.code)) map.set(c, 'hint')
    }
    return map
  }, [t.input, t.verdict, hint])

  const rootLit: LightColor | null =
    litMap.size > 0 ? Array.from(litMap.values())[0] : null

  // Drag handlers
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      px: e.clientX,
      py: e.clientY,
      rx0: tilt.rx,
      ry0: tilt.ry,
      moved: false,
    }
    setDragging(true)
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = dragRef.current
    if (!s) return
    const dx = e.clientX - s.px
    const dy = e.clientY - s.py
    if (!s.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) s.moved = true
    if (s.moved) {
      setTilt({
        rx: clamp(s.rx0 - dy * TILT_PER_PX, -MAX_TILT, MAX_TILT),
        ry: clamp(s.ry0 + dx * TILT_PER_PX, -MAX_TILT * 1.4, MAX_TILT * 1.4),
      })
    }
  }
  const onPointerUp = () => {
    const s = dragRef.current
    if (s?.moved) wasDraggedRef.current = true
    dragRef.current = null
    setDragging(false)
  }
  const onDoubleClick = () => setTilt({ rx: 0, ry: 0 })

  const glossX = 50 - tilt.ry * 1.6
  const glossY = 25 - tilt.rx * 1.6

  return (
    <div className="flex flex-col w-full max-w-md mx-auto h-[100svh] px-4 pt-[max(env(safe-area-inset-top),12px)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div>
          <div className="text-[10px] tracking-[0.4em] uppercase opacity-50">Target</div>
          <div className="flex items-baseline gap-2">
            <span
              className="text-4xl font-bold tracking-wider transition-colors"
              style={{
                color:
                  t.verdict === 'correct' ? LIGHT.correct
                  : t.verdict === 'wrong' ? LIGHT.wrong
                  : LIGHT.hint,
              }}
            >
              {t.target}
            </span>
            <span className="font-mono text-xs opacity-50">{codeOf(t.target).join('')}</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] tracking-[0.4em] uppercase opacity-50">
            {t.settings.unlocked}/{totalLessons} · streak
          </div>
          <div className="font-mono text-xl">{t.streak}</div>
        </div>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="ml-2 px-3 py-1 text-xs rounded-full"
          style={{ border: '1px solid var(--color-line-dim)' }}
          aria-label="設定"
        >
          ⚙
        </button>
      </div>

      {/* Gadget */}
      <div
        style={{
          perspective: '1500px',
          perspectiveOrigin: '50% 35%',
          padding: '8px 4px 14px',
        }}
      >
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={onDoubleClick}
          style={{
            position: 'relative',
            transformStyle: 'preserve-3d',
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition: dragging ? 'none' : 'transform 220ms ease-out',
            touchAction: 'none',
            cursor: dragging ? 'grabbing' : 'grab',
          }}
        >
          {/* Outer metallic bezel */}
          <div
            className="rounded-[30px] relative"
            style={{
              padding: 8,
              background:
                'linear-gradient(155deg, #3a5d96 0%, #1d3360 25%, #0a1428 60%, #060d1c 100%)',
              boxShadow: [
                '0 44px 70px -22px rgba(0,0,0,0.85)',
                '0 18px 32px -10px rgba(0,0,0,0.6)',
                'inset 0 2px 0 rgba(255,255,255,0.28)',
                'inset 0 -3px 0 rgba(0,0,0,0.7)',
                'inset 1px 0 0 rgba(255,255,255,0.06)',
                'inset -1px 0 0 rgba(0,0,0,0.5)',
              ].join(', '),
            }}
          >
            {/* Inner recessed screen */}
            <div
              className="rounded-[22px] relative overflow-hidden"
              style={{
                background: 'linear-gradient(180deg, #0a1428 0%, #060d1c 100%)',
                boxShadow: [
                  'inset 0 4px 8px rgba(0,0,0,0.85)',
                  'inset 0 -1px 0 rgba(255,255,255,0.04)',
                  'inset 0 0 0 1px rgba(72,108,164,0.45)',
                ].join(', '),
              }}
            >
              {/* Title bar */}
              <div
                className="flex items-center justify-between px-4 py-2"
                style={{
                  borderBottom: '1px solid rgba(72,108,164,0.3)',
                  background: 'linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0))',
                }}
              >
                <div
                  className="flex items-center gap-2 text-[13px] font-semibold tracking-[2.5px]"
                  style={{ color: '#e8f4ff' }}
                >
                  <span>MORSE</span>
                  <svg width="18" height="18" viewBox="0 0 22 22" aria-hidden>
                    <line x1="11" y1="2" x2="4" y2="14" stroke="#e8f4ff" strokeWidth="1.6" strokeLinecap="round" />
                    <line x1="11" y1="2" x2="18" y2="14" stroke="#e8f4ff" strokeWidth="1.6" strokeLinecap="round" />
                    <line x1="11" y1="2" x2="11" y2="20" stroke="#e8f4ff" strokeWidth="1.6" strokeLinecap="round" />
                    <circle cx="11" cy="1.5" r="1.4" fill="#e8f4ff" />
                  </svg>
                  <span>CODE</span>
                </div>
                <div
                  className="rounded-full"
                  style={{
                    width: 14,
                    height: 14,
                    background: '#04081a',
                    boxShadow:
                      'inset 0 2px 3px rgba(0,0,0,0.95), inset 0 -1px 0 rgba(255,255,255,0.05), 0 0 0 1.5px rgba(72,108,164,0.55)',
                  }}
                />
              </div>

              {/* SVG tree */}
              <div
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(72,108,164,0.28) 1px, transparent 1px)',
                  backgroundSize: '14px 14px',
                }}
              >
                <svg
                  viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
                  preserveAspectRatio="xMidYMid meet"
                  style={{ width: '100%', display: 'block' }}
                >
                  <defs>
                    {(['nav', 'correct', 'wrong', 'hint'] as const).map((k) => (
                      <Fragment key={k}>
                        <radialGradient id={`sphere-${k}`} cx="34%" cy="28%" r="82%">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                          <stop offset="14%" stopColor="#ffffff" stopOpacity="0.95" />
                          <stop offset="38%" stopColor={LIGHT[k]} stopOpacity="1" />
                          <stop offset="78%" stopColor={LIGHT[k]} stopOpacity="0.95" />
                          <stop offset="100%" stopColor={LIGHT[k]} stopOpacity="0.55" />
                        </radialGradient>
                        <linearGradient id={`tube-${k}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={LIGHT[k]} stopOpacity="0.5" />
                          <stop offset="22%" stopColor={LIGHT[k]} stopOpacity="0.95" />
                          <stop offset="50%" stopColor={LIGHT[k]} stopOpacity="1" />
                          <stop offset="78%" stopColor={LIGHT[k]} stopOpacity="0.95" />
                          <stop offset="100%" stopColor={LIGHT[k]} stopOpacity="0.5" />
                        </linearGradient>
                        <linearGradient id={`filament-${k}`} x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor={LIGHT[k]} stopOpacity="0.3" />
                          <stop offset="20%" stopColor="#ffffff" stopOpacity="0.95" />
                          <stop offset="80%" stopColor="#ffffff" stopOpacity="0.95" />
                          <stop offset="100%" stopColor={LIGHT[k]} stopOpacity="0.3" />
                        </linearGradient>
                        <filter id={`glow-${k}`} x="-150%" y="-150%" width="400%" height="400%">
                          <feDropShadow dx="0" dy="0" stdDeviation="1.4" floodColor={LIGHT[k]} floodOpacity="1" />
                          <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor={LIGHT[k]} floodOpacity="0.6" />
                          <feDropShadow dx="0" dy="0" stdDeviation="9" floodColor={LIGHT[k]} floodOpacity="0.3" />
                        </filter>
                      </Fragment>
                    ))}
                  </defs>

                  {/* Antenna at top, with stub line connecting down to root spine center */}
                  <g filter={rootLit ? `url(#glow-${rootLit})` : undefined}>
                    {(() => {
                      const c = rootLit ? LIGHT[rootLit] : '#e8f4ff'
                      const ax = ANTENNA_POS.x
                      const ay = ANTENNA_POS.y
                      return (
                        <>
                          {/* Antenna icon (Y-shape) */}
                          <circle cx={ax} cy={ay - 16} r={2.5} fill={c} />
                          <line x1={ax} y1={ay - 14} x2={ax - 10} y2={ay - 2} stroke={c} strokeWidth="1.5" strokeLinecap="round" />
                          <line x1={ax} y1={ay - 14} x2={ax + 10} y2={ay - 2} stroke={c} strokeWidth="1.5" strokeLinecap="round" />
                          <line x1={ax} y1={ay - 14} x2={ax} y2={ay + 6} stroke={c} strokeWidth="1.5" strokeLinecap="round" />
                          {/* Stub from antenna down to root spine */}
                          <line x1={ax} y1={ay + 6} x2={ROOT_POS.x} y2={ROOT_POS.y - 8} stroke={c} strokeWidth="1.4" strokeLinecap="round" opacity={rootLit ? 1 : 0.6} />
                        </>
                      )
                    })()}
                  </g>

                  {/* Edges with L-shape paths + edge-shape symbols */}
                  {layout.edges.map((e) => {
                    const lit = litMap.get(e.toCode) ?? null
                    const { path, sx, sy } = buildEdge(e)
                    const showShape = true
                    return (
                      <g key={e.toCode}>
                        <path
                          d={path}
                          fill="none"
                          stroke={lit ? LIGHT[lit] : '#3a5687'}
                          strokeWidth={lit ? 2 : 1.2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity={lit ? 1 : 0.7}
                          filter={lit ? `url(#glow-${lit})` : undefined}
                        />
                        {showShape &&
                          (e.symbol === '.' ? (
                            <Bulb x={sx} y={sy} lit={lit} />
                          ) : (
                            <Tube x={sx} y={sy} lit={lit} />
                          ))}
                      </g>
                    )
                  })}

                  {/* Letter labels — spine above the line, off-spine below the connector shape */}
                  {layout.nodes.map((n) => {
                    const lit = litMap.get(n.code)
                    const isTarget = n.letter === t.target
                    // A spine letter has its first symbol repeated through the whole code.
                    const isSpine = n.code.split('').every((c) => c === n.code[0])
                    // Push labels of depth-3+ letters further below so they
                    // clear the connector shape on a short L-segment.
                    const labelDy = isSpine ? -13 : n.depth >= 3 ? 21 : 16
                    const arrowDy = isSpine ? -26 : -18
                    const fontSize = isTarget
                      ? 20
                      : isSpine
                        ? 18
                        : n.depth >= 3
                          ? 13
                          : 16
                    const fill = lit ? LIGHT[lit] : isTarget ? LIGHT.hint : '#e8f4ff'
                    return (
                      <g
                        key={n.letter}
                        onClick={(ev) => {
                          ev.stopPropagation()
                          handleNodeTap(n)
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <rect
                          x={n.x - 14}
                          y={n.y - 14}
                          width={28}
                          height={28}
                          fill="transparent"
                        />
                        <text
                          x={n.x}
                          y={n.y + labelDy}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill={fill}
                          fontSize={fontSize}
                          fontWeight={isTarget ? 800 : 700}
                          fontFamily="system-ui, sans-serif"
                          letterSpacing="0.5"
                          style={
                            isTarget && !lit
                              ? { filter: 'drop-shadow(0 0 4px rgba(255,216,77,0.9))' }
                              : undefined
                          }
                        >
                          {n.letter}
                        </text>
                        {isTarget && !lit && (
                          <g
                            transform={`translate(${n.x}, ${n.y + arrowDy})`}
                            style={{ filter: 'drop-shadow(0 0 3px rgba(255,216,77,0.9))' }}
                          >
                            <path d="M -5 -4 L 5 -4 L 0 3 Z" fill={LIGHT.hint} opacity={0.95} />
                          </g>
                        )}
                      </g>
                    )
                  })}
                </svg>
              </div>
            </div>

            {/* Specular highlight */}
            <div
              aria-hidden
              style={{
                position: 'absolute',
                inset: 6,
                borderRadius: 22,
                pointerEvents: 'none',
                background: `radial-gradient(ellipse 65% 50% at ${glossX}% ${glossY}%, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.05) 28%, rgba(255,255,255,0) 55%)`,
                mixBlendMode: 'screen',
              }}
            />
          </div>

          {/* Card thickness */}
          <div
            aria-hidden
            style={{
              position: 'absolute',
              inset: -3,
              borderRadius: 32,
              transform: 'translateZ(-14px)',
              background: '#04081a',
              boxShadow: '0 0 0 1px rgba(72,108,164,0.45)',
              pointerEvents: 'none',
            }}
          />
        </div>
      </div>

      {/* Skip + key */}
      <div className="flex items-center justify-between mt-1 mb-2">
        <button
          type="button"
          onClick={t.skip}
          className="text-xs tracking-widest uppercase px-3 py-1 rounded-full"
          style={{ border: '1px solid var(--color-line-dim)', opacity: 0.7 }}
        >
          Skip ▶
        </button>
        <div className="text-[10px] tracking-[0.3em] uppercase opacity-50">
          tap key → light traces tree
        </div>
      </div>

      <div className="pb-[max(env(safe-area-inset-bottom),12px)]">
        <KeyButton
          pressing={t.pressing}
          onPressStart={t.onPressStart}
          onPressEnd={t.onPressEnd}
        />
      </div>

      <SettingsSheet
        open={settingsOpen}
        settings={t.settings}
        unlockedCount={t.settings.unlocked}
        totalCount={totalLessons}
        onClose={() => setSettingsOpen(false)}
        onChange={t.updateSettings}
        onReset={() => {
          t.resetProgress()
          setSettingsOpen(false)
        }}
      />
    </div>
  )
}
