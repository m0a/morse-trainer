// Progressive letter introduction order (custom, optimized for early wins).
// Starts with the simplest contrasts (single dit/dah, then 2-symbol codes),
// then expands outward through the dichotomic tree.
export const LESSON_ORDER: string[] = [
  'E', 'T',          // 1 symbol
  'I', 'A', 'N', 'M', // 2 symbols
  'S', 'U', 'R', 'W', 'D', 'K', 'G', 'O', // 3 symbols
  'H', 'V', 'F', 'L', 'P', 'J', 'B', 'X', 'C', 'Y', 'Z', 'Q', // 4 symbols
]

export const totalLessons = LESSON_ORDER.length

// Returns the active alphabet given how many lessons unlocked (>=1).
export const lettersAt = (unlocked: number): string[] =>
  LESSON_ORDER.slice(0, Math.max(1, Math.min(unlocked, totalLessons)))

// Pick a random target from the unlocked set, optionally avoiding `last`.
export const pickTarget = (unlocked: number, last?: string): string => {
  const pool = lettersAt(unlocked)
  if (pool.length === 1) return pool[0]
  let pick = pool[Math.floor(Math.random() * pool.length)]
  let guard = 0
  while (pick === last && guard++ < 8) {
    pick = pool[Math.floor(Math.random() * pool.length)]
  }
  return pick
}
