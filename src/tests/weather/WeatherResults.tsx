import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { download, toCSV } from '@/shared/data/export'
import { supabase } from '@/shared/data/supabase'
import { defaults, order, weatherEmoji, type WeatherState } from './weatherCues'
import type { Answer } from './WeatherLab'

interface ResponseRow {
  participant_id: string
  submitted_at: string
  answers: (Answer & { rating: number })[]
}

async function fetchResponses(signal: AbortSignal) {
  if (!supabase) throw new Error('Supabase is unavailable')
  const access = await supabase.rpc('is_researcher').abortSignal(signal)
  if (access.error) throw access.error
  if (!access.data) throw new Error('researcher')
  const rows: ResponseRow[] = []
  // Keep the first page's count so concurrent submissions wait for the next refresh.
  let total = Infinity
  while (rows.length < total) {
    const { data, error, count } = await supabase.from('weather_responses')
      .select('participant_id, submitted_at, answers', { count: 'exact' })
      .order('submitted_at').order('participant_id')
      .range(rows.length, rows.length + 499).abortSignal(signal)
    if (error) throw error
    if (!data.length) break
    total = Math.min(total, count ?? Infinity)
    rows.push(...data)
    if (count === null && data.length < 500) break
  }
  return rows.reverse()
}

function exportResponses(rows: ResponseRow[]) {
  const records = rows.flatMap(({ participant_id, submitted_at, answers }) =>
    answers.map(({ state, selected, rating, suggestion }) => ({
      participant_id, submitted_at, state, selected: selected.join('|'),
      included_state: selected.includes(state), rating,
      suggestion: /^\s*[=+@-]/.test(suggestion) ? "'" + suggestion : suggestion,
    })))
  download('weather-responses.csv', toCSV(records), 'text/csv;charset=utf-8')
}

export function WeatherResults() {
  const [rows, setRows] = useState<ResponseRow[]>([])
  const [updated, setUpdated] = useState<Date>()
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<WeatherState | 'all'>('all')
  const [limit, setLimit] = useState(20)

  useEffect(() => {
    const controller = new AbortController()
    let timer: number
    async function refresh() {
      try {
        const responses = await fetchResponses(AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]))
        if (controller.signal.aborted) return
        setRows(responses)
        setUpdated(new Date())
        setError('')
      } catch (reason) {
        if (controller.signal.aborted) return
        if (reason instanceof Error && reason.message === 'researcher') {
          setRows([])
          setUpdated(undefined)
          setError('Sign in with an account on the researcher list.')
          return
        }
        setError('Couldn’t load results. Check your connection and the weather survey database setup. Retrying in 10 seconds.')
      }
      timer = window.setTimeout(refresh, 10000)
    }
    void refresh()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [])

  const answers = rows.flatMap(row => row.answers)
  const feedback = answers.filter(answer => filter === 'all' || filter === answer.state)
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!updated && !error && <p role="status">Loading responses…</p>}
      {updated && <>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">{rows.length} completed {rows.length === 1 ? 'survey' : 'surveys'}</h2>
            <p className="text-sm text-neutral-300">Updated {updated.toLocaleTimeString()} · Checks every 10 seconds</p>
          </div>
          <Button disabled={!rows.length} onClick={() => exportResponses(rows)}>Download CSV</Button>
        </div>
        {!rows.length ? <p>Results will appear here when someone finishes the survey.</p> : <>
          <p>Each bar shows how many people chose that answer. People could pick more than one, so percentages can add up to more than 100%.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {order.map(state => {
              const group = answers.filter(answer => answer.state === state)
              const mean = group.reduce((sum, answer) => sum + answer.rating, 0) / group.length
              const matches = group.filter(answer => answer.selected.includes(state)).length
              return (
                <section key={state} className="rounded-2xl bg-neutral-800 p-5">
                  <h3 className="text-lg font-semibold">{weatherEmoji[state]} {defaults[state].label}</h3>
                  <div className="my-4 flex flex-wrap gap-6">
                    <div><strong className="block text-2xl">{Math.round(100 * matches / group.length)}%</strong>Chose this state</div>
                    <div><strong className="block text-2xl">{mean.toFixed(2)} / 5</strong>Average rating</div>
                  </div>
                  {order.map(option => {
                    const count = group.filter(answer => answer.selected.includes(option)).length
                    const percent = Math.round(100 * count / group.length)
                    return (
                      <div key={option} className="mt-3 text-sm">
                        <div className="flex justify-between gap-3">
                          <span>{defaults[option].label}</span>
                          <span className="shrink-0 tabular-nums">{count} ({percent}%)</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-neutral-700">
                          <div className={option === state ? 'h-full bg-orange-400' : 'h-full bg-neutral-400'} style={{ width: percent + '%' }} />
                        </div>
                      </div>
                    )
                  })}
                </section>
              )
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Suggestions ({feedback.length})</h2>
            <select aria-label="Filter suggestions by weather" className="rounded-lg bg-neutral-800 p-3" value={filter}
              onChange={event => { setFilter(event.target.value as typeof filter); setLimit(20) }}>
              <option value="all">All weather states</option>
              {order.map(state => <option key={state} value={state}>{defaults[state].label}</option>)}
            </select>
          </div>
          <ul className="divide-y divide-neutral-700">
            {feedback.slice(0, limit).map((answer, index) => (
              <li key={index} className="py-4">
                <p className="text-sm text-neutral-300">{defaults[answer.state].label} · Rated {answer.rating}/5</p>
                <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{answer.suggestion}</p>
              </li>
            ))}
          </ul>
          {feedback.length > limit && <Button onClick={() => setLimit(limit + 20)}>Show more suggestions</Button>}
        </>}
      </>}
    </>
  )
}
