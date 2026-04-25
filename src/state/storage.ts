export type Settings = {
  ditMs: number
  freq: number
  volume: number
  unlocked: number
}

export const DEFAULTS: Settings = {
  ditMs: 100,
  freq: 600,
  volume: 0.18,
  unlocked: 2, // start with E + T
}

const KEY = 'morse-trainer:v1'

export const loadSettings = (): Settings => {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULTS
    const parsed = JSON.parse(raw) as Partial<Settings>
    return { ...DEFAULTS, ...parsed }
  } catch {
    return DEFAULTS
  }
}

export const saveSettings = (s: Settings) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // ignore quota errors
  }
}
