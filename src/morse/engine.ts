import type { Symbol } from './codes'

// Tap vs hold classification given hold duration (ms) and dit duration (ms).
// Threshold: anything >= 2 dit units is treated as a dah.
export const classifyPress = (holdMs: number, dit: number): Symbol =>
  holdMs >= dit * 2 ? '-' : '.'

export const symbolsToString = (s: Symbol[]): string => s.join('')

export const compareCodes = (input: Symbol[], target: Symbol[]): boolean =>
  input.length === target.length && input.every((s, i) => s === target[i])

// Inter-character gap (in ms) before we auto-commit the current symbol buffer.
// Standard Morse: char gap = 3 dits.
export const charGapMs = (dit: number) => dit * 3
