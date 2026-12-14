import { useState } from 'react'
import { TwinCanvas } from '@/shared/components/TwinCanvas'
import { Button } from '@/components/ui/button'

const cues = {
  cold: { label: 'Below 5 °C or snowing', color: '#ffffff', opening: 0.12 },
  storm: { label: 'Rain, thunderstorms or strong wind', color: '#468eff', opening: 0.5 },
  hot: { label: 'Above 28 °C', color: '#ff1000', opening: 1 },
  mild: { label: 'All other conditions', color: '#ff7900', opening: 1 },
}
type WeatherState = keyof typeof cues
const order = Object.keys(cues) as WeatherState[]
const studio = () => null

function petalOffset(state: WeatherState, seconds: number) {
  switch (state) {
    case 'cold':
      return 0.018 * Math.sin(32 * seconds)
    case 'storm':
      return 0.12 * Math.sin(2.7 * seconds + Math.sin(1.7 * seconds)) + 0.05 * Math.sin(5.3 * seconds)
    case 'hot':
      return 0
    case 'mild':
      return 0.05 * (Math.cos(1.4 * seconds) - 1)
  }
}

export function WeatherLab() {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<WeatherState[][]>(() => order.map(() => []))
  const finished = step === order.length
  const state = order[Math.min(step, order.length - 1)]
  const cue = cues[state]
  const read = () => ({
    health: 1, pulse: 0, listening: false, voice: 0,
    fixedFlowerCenter: true,
    headOpenness: cue.opening + petalOffset(state, performance.now() / 1000),
    flowerLightColor: cue.color,
    flowerCenterGlow: 1,
  })
  const result = () => JSON.stringify(order.map((state, index) => ({ state, selected: answers[index] })), null, 2)
  const [saved, setSaved] = useState(false)
  function advance() {
    if (step === order.length - 1) {
      try {
        localStorage.setItem('weather-survey-' + crypto.randomUUID(), result())
        setSaved(true)
      } catch { setSaved(false) }
    }
    setStep(step + 1)
  }
  return (
    <main className="grid h-dvh grid-rows-[minmax(0,1fr)_auto] bg-background md:grid-cols-[minmax(0,1fr)_24rem] md:grid-rows-1">
      <div className="min-h-0 min-w-0"><TwinCanvas form="plant" getState={read} getWeather={studio} /></div>
      <section className="max-h-[55dvh] overflow-auto p-5 md:my-auto md:max-h-full md:p-8">
        {finished ? <>
          <h1 className="text-xl font-semibold">Survey complete</h1>
          <p className="my-3">{saved ? 'Your answers are saved in this browser.' : 'Download your answers to save them.'}</p>
          <a className="underline" download="weather-responses.json" href={'data:application/json;charset=utf-8,' + encodeURIComponent(result())}>Download answers</a>
        </> : <>
          <p aria-live="polite" className="mb-2 text-sm text-muted-foreground">Question {step + 1} of {order.length}</p>
          <fieldset>
            <legend className="text-xl font-semibold">What weather condition do you think the flower is in right now?</legend>
            <p className="my-2 text-sm">Select all that apply.</p>
            <div className="grid gap-2">{order.map(option => (
              <label key={option} className="flex items-center gap-2 rounded-md border p-2">
                <input type="checkbox" checked={answers[step].includes(option)} onChange={({ target }) => setAnswers(previous => previous.map((selected, i) =>
                  i !== step ? selected : target.checked ? [...selected, option] : selected.filter(item => item !== option)
                ))} />{cues[option].label}
              </label>
            ))}</div>
          </fieldset>
          <Button className="mt-4" disabled={!answers[step].length} onClick={advance}>{step === order.length - 1 ? 'Finish survey' : 'Next question'}</Button>
        </>}
      </section>
    </main>
  )
}
