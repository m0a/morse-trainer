// Sustained sine tone with fast attack/release to avoid clicks.
// Designed for press/release pattern: start() on keydown, stop() on keyup.

let ctx: AudioContext | null = null

const getCtx = (): AudioContext => {
  if (!ctx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new Ctor()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export type ToneHandle = { stop: () => void }

export const startTone = (freq = 600, gain = 0.18): ToneHandle => {
  const c = getCtx()
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  g.gain.setValueAtTime(0.0001, c.currentTime)
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + 0.008)
  osc.connect(g).connect(c.destination)
  osc.start()

  let stopped = false
  return {
    stop: () => {
      if (stopped) return
      stopped = true
      const t = c.currentTime
      g.gain.cancelScheduledValues(t)
      g.gain.setValueAtTime(g.gain.value, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.012)
      osc.stop(t + 0.02)
    },
  }
}

// Audio APIs require a user-gesture-initiated resume on iOS Safari.
export const primeAudio = () => getCtx()

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// Play a Morse code string (e.g., '.-') with the given dit unit.
// Intra-symbol gap = 1 dit. Returns when finished.
export const playCode = async (
  code: string,
  dit: number,
  freq: number,
  gain: number,
  signal?: { aborted: boolean },
) => {
  primeAudio()
  for (let i = 0; i < code.length; i++) {
    if (signal?.aborted) return
    const sym = code[i]
    const dur = sym === '-' ? dit * 3 : dit
    const handle = startTone(freq, gain)
    await sleep(dur)
    handle.stop()
    if (i < code.length - 1) await sleep(dit)
  }
}
