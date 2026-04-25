import type { Settings } from '../state/storage'

type Props = {
  open: boolean
  settings: Settings
  unlockedCount: number
  totalCount: number
  onClose: () => void
  onChange: (patch: Partial<Settings>) => void
  onReset: () => void
}

const Row = ({
  label,
  value,
  children,
}: {
  label: string
  value: string
  children: React.ReactNode
}) => (
  <label className="block">
    <div className="flex justify-between items-baseline mb-1">
      <span className="text-sm uppercase tracking-widest opacity-70">{label}</span>
      <span className="font-mono text-sm">{value}</span>
    </div>
    {children}
  </label>
)

const sliderClass =
  'w-full appearance-none h-2 rounded-full bg-[color:var(--color-bg-elevated)] outline-none accent-[color:var(--color-line)]'

export const SettingsSheet = ({
  open,
  settings,
  unlockedCount,
  totalCount,
  onClose,
  onChange,
  onReset,
}: Props) => {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-end"
      style={{ background: 'rgba(0,0,0,0.55)' }}
      onClick={onClose}
    >
      <div
        className="w-full p-6 pb-10 rounded-t-3xl"
        style={{
          background: 'var(--color-bg)',
          borderTop: '1px solid var(--color-line-dim)',
          maxHeight: '80vh',
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-lg tracking-widest uppercase">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 text-sm rounded-full"
            style={{ border: '1px solid var(--color-line-dim)' }}
          >
            閉じる
          </button>
        </div>

        <div className="space-y-5">
          <Row label="dit duration" value={`${settings.ditMs} ms`}>
            <input
              type="range"
              min={60}
              max={200}
              step={5}
              value={settings.ditMs}
              onChange={(e) => onChange({ ditMs: Number(e.target.value) })}
              className={sliderClass}
            />
          </Row>

          <Row label="frequency" value={`${settings.freq} Hz`}>
            <input
              type="range"
              min={400}
              max={900}
              step={10}
              value={settings.freq}
              onChange={(e) => onChange({ freq: Number(e.target.value) })}
              className={sliderClass}
            />
          </Row>

          <Row label="volume" value={`${Math.round(settings.volume * 100)}%`}>
            <input
              type="range"
              min={0}
              max={0.4}
              step={0.01}
              value={settings.volume}
              onChange={(e) => onChange({ volume: Number(e.target.value) })}
              className={sliderClass}
            />
          </Row>

          <div>
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-sm uppercase tracking-widest opacity-70">
                progress
              </span>
              <span className="font-mono text-sm">
                {unlockedCount} / {totalCount}
              </span>
            </div>
            <button
              type="button"
              onClick={onReset}
              className="w-full mt-2 py-2 rounded-lg text-sm tracking-widest uppercase"
              style={{
                border: '1px solid var(--color-wrong)',
                color: 'var(--color-wrong)',
              }}
            >
              進捗をリセット
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
