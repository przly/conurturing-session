import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Copy, Pause, Play } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { supabase } from '@/shared/data/supabase'
import { TwinCanvas } from '@/shared/components/TwinCanvas'
import { Button } from '@/components/ui/button'

import { loadCues, order, readFlower, studio, weatherEmoji, type WeatherState } from './weatherCues'

const surveyLink = 'https://conurturing-session.vercel.app/?lab=weather'

function ShareSurvey() {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle')

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(surveyLink)
      setCopyState('copied')
    } catch {
      setCopyState('manual')
    }
  }

  return (
    <div className="space-y-6">
      <p className="text-neutral-300">Want to help us reach more people? Share this survey with your friends.</p>
      <Button type="button" onClick={copyLink}
        className="min-h-12 w-full rounded-full border-0 bg-orange-400 text-neutral-950 shadow-none inset-shadow-none! transition-none hover:bg-orange-300 data-pressed:bg-orange-300">
        <Copy /> <span aria-live="polite">{copyState === 'copied' ? 'Link copied!' : 'Copy link'}</span>
      </Button>
      {copyState === 'manual' && (
        <label className="block text-sm">
          Copy this link to share the survey
          <input readOnly value={surveyLink} onFocus={event => event.target.select()}
            className="mt-2 w-full rounded-lg border border-neutral-500 p-3" />
        </label>
      )}
    </div>
  )
}

function shuffleOptions() {
  const options = [...order]
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const current = options[i]
    options[i] = options[j]
    options[j] = current
  }
  return options
}

export interface Answer {
  state: WeatherState
  selected: WeatherState[]
  rating: number | null
  suggestion: string
}

export function WeatherLab() {
  const [step, setStep] = useState(() =>
    new URLSearchParams(window.location.search).get('preview') === 'thanks' ? order.length : 0
  )
  const [choices] = useState(() => order.map(shuffleOptions))
  const [phase, setPhase] = useState<'guess' | 'rating' | 'suggestion'>('guess')
  const [answers, setAnswers] = useState<Answer[]>(() => order.map(state => ({
    state, selected: [], rating: null, suggestion: '',
  })))
  const answer = answers[step]
  function updateAnswer(change: Partial<Answer>) {
    setAnswers(previous => previous.map((item, index) => index === step ? { ...item, ...change } : item))
  }
  const finished = step === order.length
  const state = order[Math.min(step, order.length - 1)]
  const [cues] = useState(loadCues)
  const cue = cues[state]
  const reduceMotion = useReducedMotion()
  const [paused, setPaused] = useState<boolean | null>(null)
  const still = paused ?? reduceMotion
  const panel = useRef<HTMLElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    panel.current?.scrollTo(0, 0)
    panel.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [step, phase])
  const read = () => readFlower(state, cue, Boolean(still))
  const result = () => JSON.stringify(answers, null, 2)
  const [localError, setLocalError] = useState(false)
  const [participantId] = useState(() => crypto.randomUUID())
  const [submission, setSubmission] = useState<'local' | 'pending' | 'sent' | 'failed'>('local')
  async function submit() {
    if (!supabase) return
    setSubmission('pending')
    try {
      const { error } = await supabase.rpc('submit_weather_response', {
        p_id: participantId, p_answers: answers,
      }).abortSignal(AbortSignal.timeout(20000))
      setSubmission(error ? 'failed' : 'sent')
    } catch {
      setSubmission('failed')
    }
  }

  function goBack() {
    if (phase === 'suggestion') return setPhase('rating')
    if (phase === 'rating') return setPhase('guess')
    if (step > 0) {
      setStep(step - 1)
      setPhase('suggestion')
    }
  }

  function advance() {
    if (!ready || needsAnswer) return
    if (phase === 'guess') return setPhase('rating')
    if (phase === 'rating') return setPhase('suggestion')
    setPhase('guess')
    if (step === order.length - 1) {
      try {
        localStorage.setItem('weather-survey-' + participantId, result())
      } catch { setLocalError(true) }
      void submit()
    }
    setStep(step + 1)
  }
  const phaseIndex = ['guess', 'rating', 'suggestion'].indexOf(phase)
  const last = phase === 'suggestion' && step === order.length - 1
  const question = {
    guess: 'What weather do you think the flower is showing?',
    rating: 'How well does the flower show this weather?',
    suggestion: 'How could the flower show this weather more clearly?',
  }[phase]
  const needsAnswer = (phase === 'guess' && !answer?.selected.length) ||
    (phase === 'rating' && answer.rating === null) ||
    (phase === 'suggestion' && !answer.suggestion.trim())

  return (
    <main className="grid h-dvh grid-rows-[38dvh_minmax(0,1fr)] bg-background font-sans md:grid-cols-[minmax(0,1fr)_clamp(24rem,42vw,32rem)] md:grid-rows-1">
      <div className="relative min-h-0 min-w-0">
        <TwinCanvas form="plant" getState={read} getWeather={studio} onScene={scene => setReady(Boolean(scene))} />
        {ready && !finished && (
          <button type="button" onClick={() => setPaused(!still)}
            className="absolute bottom-3 left-3 flex min-h-11 items-center gap-2 rounded-full bg-black/70 px-4 text-sm text-white transition-none hover:bg-black focus-visible:outline-2 focus-visible:outline-white">
            {still ? <Play size={16} /> : <Pause size={16} />}
            {still ? 'Play' : 'Pause'}
          </button>
        )}
      </div>
      <section ref={panel} className="flex min-h-0 flex-col overflow-y-auto px-5 md:px-8 lg:px-10">
        {finished ? (
          <div className="my-auto space-y-6 py-8 md:space-y-8 md:py-12">
            <h1 tabIndex={-1} className="text-2xl font-semibold">Thanks for taking part!</h1>
            <img src="/thank-you.gif" width={480} height={400} alt=""
              className="mx-auto h-auto w-full max-w-[36dvh] rounded-2xl md:max-w-[min(100%,48dvh)]" />
            <div role="status" className="space-y-3 empty:hidden">
              {submission === 'pending' && <p>Sending your answers. Please keep this page open.</p>}
              {submission === 'failed' && <>
                <p>We couldn’t confirm your submission. Check your connection and try again.</p>
                <Button onClick={submit}>Try again</Button>
              </>}
              {submission === 'local' && localError && <p>Your browser couldn’t save your answers. Allow site storage and try again.</p>}
            </div>
            {(submission === 'sent' || (submission === 'local' && !localError)) && <ShareSurvey />}
          </div>
        ) : (
          <form className="grid h-full min-h-0 grid-rows-[auto_minmax(8rem,1fr)_auto]" onSubmit={event => { event.preventDefault(); advance() }}>
            <div className="pt-6 md:pt-12">
              <div className="flex justify-between text-sm font-medium text-neutral-300">
                <span>Weather state {step + 1} of {order.length}</span>
                <span>Step {phaseIndex + 1} of 3</span>
              </div>
              <div aria-hidden="true" className="mt-2 flex gap-1.5">
                {order.map((item, index) => (
                  <div key={item} className="h-1 flex-1 overflow-hidden rounded-full bg-neutral-700">
                    <div className="h-full bg-primary" style={{ width: index < step ? '100%' : index === step ? (phaseIndex + 1) * 100 / 3 + '%' : '0%' }} />
                  </div>
                ))}
              </div>
            </div>
            <div key={step + phase} className="-mx-1 flex flex-col overflow-y-auto px-1">
              <div className="my-auto shrink-0 py-5">
                {phase !== 'guess' && (
                  <p id="weather" className="mb-5 rounded-2xl bg-neutral-800 p-4 text-sm text-neutral-300">
                    The flower was showing this weather:
                    <strong className="mt-1 flex items-baseline gap-2 text-base font-medium text-foreground">
                      <span aria-hidden="true" className="text-lg">{weatherEmoji[state]}</span>
                      {cue.label}
                    </strong>
                  </p>
                )}
                <h1 id="question" tabIndex={-1} aria-describedby={phase === 'guess' ? undefined : 'weather'}
                  className="text-balance text-xl leading-tight font-semibold tracking-tight outline-none md:text-2xl">
                  {question}
                </h1>
                {phase === 'guess' && (
                  <fieldset aria-labelledby="question">
                    <p className="mt-2 mb-4 text-sm text-neutral-300">You can choose all the answers that fit.</p>
                    <div className="grid gap-2">
                      {choices[step].map(option => (
                        <label key={option} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-neutral-800 bg-card px-3 py-2 transition-none hover:bg-neutral-800 has-checked:border-white has-checked:bg-white has-checked:text-neutral-900 has-checked:hover:bg-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white">
                          <input className="size-5 shrink-0 accent-neutral-900 [color-scheme:dark] checked:[color-scheme:light]" type="checkbox" checked={answer.selected.includes(option)}
                            onChange={({ target }) => updateAnswer({
                              selected: target.checked ? [...answer.selected, option] : answer.selected.filter(item => item !== option),
                            })} />
                          <span aria-hidden="true">{weatherEmoji[option]}</span>
                          {cues[option].label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                {phase === 'rating' && (
                  <fieldset aria-labelledby="question" aria-describedby="range" className="mt-5">
                    <div className="grid grid-cols-5 gap-2">
                      {[1, 2, 3, 4, 5].map(score => (
                        <label key={score} className="grid h-12 cursor-pointer place-items-center rounded-xl border border-neutral-800 font-medium transition-none hover:bg-neutral-800 has-checked:border-white has-checked:bg-white has-checked:font-bold has-checked:text-neutral-900 has-checked:hover:bg-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white">
                          <input className="sr-only" type="radio" name="rating" value={score}
                            checked={answer.rating === score} onChange={() => updateAnswer({ rating: score })} />
                          {score}
                        </label>
                      ))}
                    </div>
                    <div id="range" className="mt-2 flex justify-between text-sm text-neutral-300">
                      <span><span className="sr-only">1, </span>Not at all</span>
                      <span><span className="sr-only">5, </span>Very well</span>
                    </div>
                  </fieldset>
                )}
                {phase === 'suggestion' && (
                  <>
                    <p id="hint" className="mt-2 mb-4 text-neutral-300">Think only about how the petals open and close and how the light changes.</p>
                    <label className="block text-sm font-medium">Your ideas (required)
                      <textarea maxLength={5000} required aria-describedby="hint" className="mt-2 block w-full rounded-xl border border-neutral-500 bg-card p-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-white"
                        rows={4} value={answer.suggestion} onChange={event => updateAnswer({ suggestion: event.target.value })} />
                    </label>
                  </>
                )}
              </div>
            </div>
            <div className="flex gap-3 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pt-6 md:pb-12">
              {(step > 0 || phase !== 'guess') && (
                <Button type="button" onClick={goBack}
                  className="min-h-12 rounded-full border-0 bg-neutral-800 px-4 text-base text-foreground shadow-none inset-shadow-none! transition-none hover:bg-neutral-700 data-pressed:bg-neutral-700">
                  <ArrowLeft /> Back
                </Button>
              )}
              <Button type="submit" className="min-h-12 flex-1 rounded-full border-0 shadow-none inset-shadow-none! text-base transition-none enabled:bg-orange-400 enabled:text-neutral-950 enabled:hover:bg-orange-300" disabled={!ready || needsAnswer}>
                {last ? 'Finish survey' : 'Next'} <ArrowRight />
              </Button>
            </div>
          </form>
        )}
      </section>
    </main>
  )
}
