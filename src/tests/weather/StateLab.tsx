import { useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { TwinCanvas } from '@/shared/components/TwinCanvas'
import { defaults, loadCues, order, readFlower, storageKey, studio, weatherEmoji, type WeatherState } from './weatherCues'

const sliders = [
  { key: 'opening', label: 'Petal openness', max: 1, step: 0.01 },
  { key: 'speed', label: 'Movement speed', max: 3, step: 0.05 },
  { key: 'intensity', label: 'Movement intensity', max: 0.5, step: 0.001 },
  { key: 'brightness', label: 'Brightness', max: 3, step: 0.05 },
] as const

export function StateLab() {
  const [cues, setCues] = useState(loadCues)
  const reduced = useReducedMotion()
  const [paused, setPaused] = useState<boolean | null>(null)
  const still = paused ?? Boolean(reduced)
  const [status, setStatus] = useState('Settings apply to new surveys in this browser.')

  function update(state: WeatherState, patch: Partial<typeof defaults[WeatherState]>) {
    setCues(previous => ({ ...previous, [state]: { ...previous[state], ...patch } }))
    setStatus('Unsaved changes')
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(cues))
      setStatus('Saved. Open the survey to see these settings in this browser.')
    } catch {
      setStatus('Couldn’t save. Allow site storage in your browser and try again.')
    }
  }

  return (
    <main className="mx-auto max-w-[1680px] p-4 font-sans lg:p-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Weather Lab</h1>
          <p role="status" className="mt-1 text-sm text-neutral-300">{status}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm font-medium">
          <button className="min-h-11 cursor-pointer rounded-full bg-neutral-800 px-4 hover:bg-neutral-700" onClick={() => setPaused(!still)}>
            {still ? 'Play all' : 'Pause all'}
          </button>
          <button className="min-h-11 cursor-pointer rounded-full bg-orange-400 px-5 text-neutral-950 hover:bg-orange-300" onClick={save}>Save settings</button>
          <a className="underline underline-offset-4" href="?lab=weather" target="_blank" rel="noreferrer">Open survey</a>
        </div>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {order.map(state => {
          const cue = cues[state]
          return (
            <section key={state} aria-label={cue.label} className="min-w-0 overflow-hidden rounded-2xl bg-neutral-800">
              <h2 className="flex min-h-16 items-center gap-2 px-4 font-semibold">
                <span aria-hidden="true">{weatherEmoji[state]}</span>{cue.label}
              </h2>
              <div className="h-[clamp(15rem,38dvh,28rem)]">
                <TwinCanvas form="plant" getWeather={studio} getState={() => readFlower(state, cue, still)} />
              </div>
              <div className="space-y-3 p-4 text-sm">
                {sliders.map(({ key, label, max, step }) => (
                  <label key={key} className="block">
                    <span className="flex justify-between gap-1">
                      {label}
                      <span className="tabular-nums text-neutral-300">
                        {key === 'speed' ? cue[key].toFixed(2) + '×' : Number((cue[key] * 100).toFixed(1)) + '%'}
                      </span>
                    </span>
                    <input type="range" min={0} max={max} step={step} value={cue[key]}
                      onChange={event => update(state, { [key]: event.target.valueAsNumber })}
                      className="block h-7 w-full cursor-pointer accent-orange-400" />
                  </label>
                ))}
                <label className="flex items-center justify-between gap-2">
                  Light colour
                  <span className="flex items-center gap-2 font-mono text-neutral-300">
                    {cue.color}
                    <input type="color" value={cue.color} className="size-10 cursor-pointer"
                      onChange={event => update(state, { color: event.target.value })} />
                  </span>
                </label>
                <button className="min-h-10 w-full cursor-pointer rounded-full bg-neutral-700 font-medium hover:bg-neutral-600"
                  onClick={() => update(state, defaults[state])}>Reset to default</button>
              </div>
            </section>
          )
        })}
      </div>
    </main>
  )
}
