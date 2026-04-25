import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { codeOf, type Symbol } from '../morse/codes'
import { charGapMs, classifyPress, compareCodes } from '../morse/engine'
import { LESSON_ORDER, pickTarget, totalLessons } from '../morse/curriculum'
import { primeAudio, startTone, type ToneHandle } from '../audio/tone'
import { DEFAULTS, loadSettings, saveSettings, type Settings } from './storage'

export type Verdict = 'idle' | 'correct' | 'wrong'

export type TrainerState = {
  settings: Settings
  target: string
  input: Symbol[]
  verdict: Verdict
  pressing: boolean
  streak: number
  unlockedLetters: string[]
}

export const useTrainer = () => {
  const [settings, setSettings] = useState<Settings>(DEFAULTS)
  const [target, setTarget] = useState<string>('E')
  const [input, setInput] = useState<Symbol[]>([])
  const [verdict, setVerdict] = useState<Verdict>('idle')
  const [pressing, setPressing] = useState(false)
  const [streak, setStreak] = useState(0)

  const pressStartRef = useRef<number>(0)
  const toneRef = useRef<ToneHandle | null>(null)
  const commitTimerRef = useRef<number | null>(null)
  const inputRef = useRef<Symbol[]>([])
  inputRef.current = input

  // Hydrate from storage on first mount.
  useEffect(() => {
    const loaded = loadSettings()
    setSettings(loaded)
    setTarget(pickTarget(loaded.unlocked))
  }, [])

  // Persist settings on change.
  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  const clearCommitTimer = () => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current)
      commitTimerRef.current = null
    }
  }

  const nextProblem = useCallback(
    (currentTarget: string, unlocked: number) => {
      setInput([])
      setVerdict('idle')
      setTarget(pickTarget(unlocked, currentTarget))
    },
    [],
  )

  const commitChar = useCallback(() => {
    const buf = inputRef.current
    if (buf.length === 0) return
    const expected = codeOf(target)
    const ok = compareCodes(buf, expected)
    if (ok) {
      setVerdict('correct')
      setStreak((s) => s + 1)
      // After 5 correct in a row, unlock next letter.
      setSettings((prev) => {
        const shouldUnlock = (streak + 1) % 5 === 0 && prev.unlocked < totalLessons
        return shouldUnlock ? { ...prev, unlocked: prev.unlocked + 1 } : prev
      })
      window.setTimeout(() => {
        setSettings((prev) => {
          nextProblem(target, prev.unlocked)
          return prev
        })
      }, 600)
    } else {
      setVerdict('wrong')
      setStreak(0)
      window.setTimeout(() => {
        setInput([])
        setVerdict('idle')
      }, 700)
    }
  }, [target, streak, nextProblem])

  const onPressStart = useCallback(() => {
    primeAudio()
    clearCommitTimer()
    pressStartRef.current = performance.now()
    setPressing(true)
    if (verdict !== 'idle') {
      setVerdict('idle')
      setInput([])
    }
    toneRef.current?.stop()
    toneRef.current = startTone(settings.freq, settings.volume)
  }, [settings.freq, settings.volume, verdict])

  const onPressEnd = useCallback(() => {
    if (!pressStartRef.current) return
    const held = performance.now() - pressStartRef.current
    pressStartRef.current = 0
    setPressing(false)
    toneRef.current?.stop()
    toneRef.current = null

    const sym = classifyPress(held, settings.ditMs)
    setInput((prev) => {
      const next = [...prev, sym]
      // Auto-commit if buffer length matches target length.
      const expected = codeOf(target)
      if (next.length >= expected.length) {
        clearCommitTimer()
        commitTimerRef.current = window.setTimeout(() => {
          commitChar()
        }, 80)
      } else {
        clearCommitTimer()
        commitTimerRef.current = window.setTimeout(() => {
          commitChar()
        }, charGapMs(settings.ditMs))
      }
      return next
    })
  }, [settings.ditMs, target, commitChar])

  const skip = useCallback(() => {
    clearCommitTimer()
    setStreak(0)
    nextProblem(target, settings.unlocked)
  }, [target, settings.unlocked, nextProblem])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  const resetProgress = useCallback(() => {
    setSettings((prev) => ({ ...prev, unlocked: DEFAULTS.unlocked }))
    setStreak(0)
    setInput([])
    setVerdict('idle')
    setTarget(pickTarget(DEFAULTS.unlocked))
  }, [])

  const unlockedLetters = useMemo(
    () => LESSON_ORDER.slice(0, settings.unlocked),
    [settings.unlocked],
  )

  return {
    settings,
    target,
    input,
    verdict,
    pressing,
    streak,
    unlockedLetters,
    onPressStart,
    onPressEnd,
    skip,
    updateSettings,
    resetProgress,
  }
}
