import { useEffect, useRef } from 'react'

type Props = {
  pressing: boolean
  onPressStart: () => void
  onPressEnd: () => void
}

export const KeyButton = ({ pressing, onPressStart, onPressEnd }: Props) => {
  const ref = useRef<HTMLButtonElement | null>(null)

  // Ensure release if pointer leaves window mid-press.
  useEffect(() => {
    const release = () => onPressEnd()
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
    }
  }, [onPressEnd])

  // Spacebar fallback for desktop testing.
  useEffect(() => {
    let down = false
    const kd = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !down && !e.repeat) {
        down = true
        e.preventDefault()
        onPressStart()
      }
    }
    const ku = (e: KeyboardEvent) => {
      if (e.code === 'Space' && down) {
        down = false
        e.preventDefault()
        onPressEnd()
      }
    }
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
    }
  }, [onPressStart, onPressEnd])

  return (
    <button
      ref={ref}
      type="button"
      onPointerDown={(e) => {
        e.preventDefault()
        ref.current?.setPointerCapture(e.pointerId)
        onPressStart()
      }}
      onPointerUp={(e) => {
        e.preventDefault()
        try {
          ref.current?.releasePointerCapture(e.pointerId)
        } catch {
          // ignore
        }
        onPressEnd()
      }}
      onContextMenu={(e) => e.preventDefault()}
      aria-label="送信キー"
      className="w-full select-none touch-none transition-[transform,background] duration-75 active:scale-[0.98]"
      style={{
        height: 'clamp(120px, 20vh, 180px)',
        background: pressing ? 'var(--color-line)' : 'var(--color-bg-elevated)',
        color: pressing ? 'var(--color-bg)' : 'var(--color-line)',
        border: `2px solid var(--color-line)`,
        borderRadius: 28,
        boxShadow: pressing
          ? '0 0 0 6px rgba(232,244,255,0.12), inset 0 -6px 0 rgba(0,0,0,0.15)'
          : '0 6px 0 rgba(0,0,0,0.35), inset 0 -3px 0 rgba(0,0,0,0.25)',
      }}
    >
      <span
        className="block text-xl tracking-[0.4em] font-semibold"
        style={{ opacity: pressing ? 1 : 0.85 }}
      >
        TAP / HOLD
      </span>
      <span className="block mt-1 text-xs" style={{ opacity: 0.6 }}>
        短く＝・　長く＝－
      </span>
    </button>
  )
}
