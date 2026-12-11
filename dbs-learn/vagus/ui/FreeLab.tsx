import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Activity, Dices, HeartPulse, Minus, Plus, Wind, Zap } from 'lucide-react'
import { Chart } from '../../src/ui/Chart'
import { CONFIGS, type Config } from '../sim/electrode'
import { ecap, FAST_MS, latency, SLOW_MS } from '../sim/ecap'
import { FULL, markers, TRAIN } from '../sim/markers'
import { makeNerve, type Nerve } from '../sim/nerve'
import { recruit, type Response } from '../sim/population'
import { charge as chargeOf, settled, type Shape } from '../sim/waveform'
import { useResponses } from '../app/engine'
import { DECAYS, fmtMa, FREE_KEY, loadSettings, MAX_AMP, MIN_AMP, PRE_AMPS, PRE_WIDTHS, saveSettings, SWEEPS, waveformOf, WIDTHS, type Settings } from '../app/settings'
import { TYPE_COLOR } from './NerveSection'
import { NervePanel } from './NervePanel'
import { RecruitChart } from './RecruitChart'

const SHAPES: { id: Shape; label: string }[] = [
  { id: 'rect', label: 'Square' },
  { id: 'quasiTrap', label: 'Slow fall' },
  { id: 'prepulse', label: 'Prepulse' },
]
const DIRECTIONS = [
  { id: 'any', label: 'Any spike' },
  { id: 'down', label: 'Reaching organs' },
  { id: 'up', label: 'Reaching brain' },
] as const
type Direction = (typeof DIRECTIONS)[number]['id']

const SLIDER = 1000
const toSlider = (ua: number) => Math.round((SLIDER * Math.log(ua / MIN_AMP)) / Math.log(MAX_AMP / MIN_AMP))
const fromSlider = (v: number) => MIN_AMP * (MAX_AMP / MIN_AMP) ** (v / SLIDER)
const clampAmp = (ua: number) => Math.min(MAX_AMP, Math.max(MIN_AMP, ua))
const AMPS = Array.from({ length: 90 }, (_, i) => fromSlider((SLIDER * i) / 89))

function Seg<T extends string | number>({ value, options, onChange, label, format }: { value: T; options: readonly T[]; onChange: (v: T) => void; label: string; format?: (v: T) => string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o)} type="button" aria-pressed={o === value} onClick={() => onChange(o)}>
          {format ? format(o) : String(o)}
        </button>
      ))}
    </div>
  )
}

/** Share of each type whose spike leaves the chosen way, from per-fiber outcomes. */
function shares(nerve: ReturnType<typeof makeNerve>, fibers: { up: boolean; down: boolean }[], dir: Direction) {
  const on = { A: 0, B: 0, C: 0 }
  const all = { A: 0, B: 0, C: 0 }
  nerve.fibers.forEach((f, i) => {
    const o = fibers[i]
    all[f.type] += f.share
    if (dir === 'any' ? o.up || o.down : o[dir]) on[f.type] += f.share
  })
  return { A: on.A / all.A, B: on.B / all.B, C: on.C / all.C }
}

/** Parts of the lab a practical can hide, so the learner has to read the recording or the organs. */
export type Hidden = 'recruitment' | 'nerve' | 'active' | 'guides' | 'subject'

export interface LabState {
  settings: Settings
  nerve: Nerve
  /** The current setting's fiber responses, once simulated (null while a new setting builds). */
  responses: Response[] | null
}

export function FreeLab({
  storageKey = FREE_KEY,
  preset = {},
  hide = [],
  onState,
}: {
  storageKey?: string
  preset?: Partial<Settings>
  hide?: Hidden[]
  onState?: (s: LabState) => void
}) {
  const [s, setS] = useState<Settings>(() => {
    const v = loadSettings(storageKey, preset)
    // A practical's subject is fixed: the grader knows it.
    return hide.includes('subject') && preset.seed ? { ...v, seed: preset.seed } : v
  })
  const [dir, setDir] = useState<Direction>('any')
  const set = (p: Partial<Settings>) => setS((v) => ({ ...v, ...p }))
  useEffect(() => saveSettings(s, storageKey), [s, storageKey])
  const hidden = (h: Hidden) => hide.includes(h)

  const nerve = useMemo(() => makeNerve(s.seed), [s.seed])
  const waveform = useMemo(() => waveformOf(s), [s])
  const { responses, progress } = useResponses(nerve, s.config, waveform)
  const stale = progress < 1
  useEffect(() => onState?.({ settings: s, nerve, responses: stale ? null : responses }), [onState, s, nerve, responses, stale])
  const rec = useMemo(() => (responses ? recruit(nerve, responses, s.amplitude) : null), [nerve, responses, s.amplitude])
  const curves = useMemo(() => {
    if (!responses) return null
    const ys = { A: [] as number[], B: [] as number[], C: [] as number[] }
    for (const a of AMPS) {
      const sh = shares(nerve, recruit(nerve, responses, a).fibers, dir)
      ys.A.push(sh.A)
      ys.B.push(sh.B)
      ys.C.push(sh.C)
    }
    return ys
  }, [nerve, responses, dir])

  const pulseStart = waveform.shape === 'prepulse' ? (waveform.preWidth ?? 0) : 0
  const traces = useMemo(() => {
    if (!rec) return null
    const opts = { sweeps: s.sweeps, seed: s.seed * 7 + Math.round(s.amplitude), pulseStart, waveform }
    return { fast: ecap(nerve, rec, s.amplitude, FAST_MS, opts), slow: ecap(nerve, rec, s.amplitude, SLOW_MS, { ...opts, samples: 500 }) }
  }, [nerve, rec, s.amplitude, s.sweeps, s.seed, pulseStart, waveform])
  const m = rec ? markers(nerve, rec) : null
  const now = rec ? shares(nerve, rec.fibers, 'any') : null

  // Where each type's volley is expected, from the sampled diameters: a guide for reading the trace.
  const windows = useMemo(() => {
    const span = (t: 'A' | 'B' | 'C') => {
      const ls = nerve.fibers.filter((f) => f.type === t).map((f) => pulseStart + latency(f.kind, f.diameter))
      return [Math.min(...ls), Math.max(...ls)] as const
    }
    return { A: span('A'), B: span('B'), C: span('C') }
  }, [nerve, pulseStart])
  const band = (t: 'A' | 'B' | 'C') => ({ from: windows[t][0] - 0.1, to: windows[t][1] + 0.1, color: `color-mix(in srgb, ${TYPE_COLOR[t]} 9%, transparent)`, label: t, labelColor: TYPE_COLOR[t] })

  const q = chargeOf(waveform, s.amplitude)
  const charge = q < 1000 ? `${q.toFixed(0)} nC` : `${(q / 1000).toFixed(1)} µC`
  return (
    <div className="vlab">
      <div className="vcol">
<section className="card stim-card" aria-labelledby="stim-h">
        <div className="card-head">
          <div className="card-title">
            <span className="icon-tile stim">
              <Zap size={17} />
            </span>
            <h2 id="stim-h">Stimulator</h2>
          </div>
          <div className="card-actions">
            <span className="subject mono">Subject {String(s.seed).padStart(3, '0')}</span>
            {!hidden('subject') && (
              <button type="button" className="btn small" onClick={() => set({ seed: 1 + Math.floor(Math.random() * 999) })}>
                <Dices size={14} /> New subject
              </button>
            )}
          </div>
        </div>
        <div className="card-body stim-body">
          <div className="amp">
            <label htmlFor="amp">
              Amplitude <b className="mono">{fmtMa(s.amplitude)}</b>
            </label>
            <div className="amp-row">
              <button type="button" className="icon-btn" aria-label="Lower amplitude" onClick={() => set({ amplitude: clampAmp(s.amplitude / 1.1) })}>
                <Minus size={16} />
              </button>
              <input id="amp" type="range" min={0} max={SLIDER} value={toSlider(s.amplitude)} onChange={(e) => set({ amplitude: fromSlider(+e.target.value) })} />
              <button type="button" className="icon-btn" aria-label="Raise amplitude" onClick={() => set({ amplitude: clampAmp(s.amplitude * 1.1) })}>
                <Plus size={16} />
              </button>
            </div>
            <small className="note">
              Charge per phase <b className="mono">{charge}</b> · trains at {TRAIN.frequencyHz} Hz for {TRAIN.seconds} s for the organ readouts
            </small>
          </div>
          <div className="ctl">
            <span>Cuff wiring</span>
            <select aria-label="Cuff wiring" value={s.config} onChange={(e) => set({ config: e.target.value as Config })}>
              {(Object.keys(CONFIGS) as Config[]).map((c) => (
                <option key={c} value={c}>
                  {CONFIGS[c].label}
                </option>
              ))}
            </select>
            <small className="note">{CONFIGS[s.config].detail}</small>
          </div>
          <div className="ctl">
            <span>Pulse shape</span>
            <div className="seg" role="group" aria-label="Pulse shape">
              {SHAPES.map((o) => (
                <button key={o.id} type="button" aria-pressed={s.shape === o.id} onClick={() => set({ shape: o.id })}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div className="ctl">
            <span>{s.shape === 'quasiTrap' ? 'Plateau' : 'Pulse width'} (ms)</span>
            <Seg label="Pulse width" value={s.width} options={WIDTHS} onChange={(width) => set({ width })} />
          </div>
          {s.shape === 'quasiTrap' && (
            <div className="ctl">
              <span>Fall time constant (ms)</span>
              <Seg label="Fall time constant" value={s.decay} options={DECAYS} onChange={(decay) => set({ decay })} />
            </div>
          )}
          {s.shape === 'prepulse' && (
            <>
              <div className="ctl">
                <span>Prepulse (µA, negative = hyperpolarising)</span>
                <Seg label="Prepulse current" value={s.preAmp} options={PRE_AMPS} onChange={(preAmp) => set({ preAmp })} />
              </div>
              <div className="ctl">
                <span>Prepulse length (ms)</span>
                <Seg label="Prepulse length" value={s.preWidth} options={PRE_WIDTHS} onChange={(preWidth) => set({ preWidth })} />
              </div>
            </>
          )}
          <PulseSketch shape={s.shape} width={s.width} decay={s.decay} preAmp={s.preAmp} preWidth={s.preWidth} amplitude={s.amplitude} />
        </div>
        <div className="card-foot">
          {stale ? (
            <span className="building" role="status">
              Simulating fibers for this setting… {Math.round(progress * 100)}%
              <span className="bar">
                <i style={{ width: progress * 100 + '%' }} />
              </span>
            </span>
          ) : hidden('active') ? (
            <span className="kv" role="status">
              Ready. Fiber counts are hidden for this practical: read the recording and the organs.
            </span>
          ) : (
            now && (
              <span className="kv" role="status">
                Active now: <b style={{ color: TYPE_COLOR.A }}>A {Math.round(now.A * 100)}%</b> · <b style={{ color: TYPE_COLOR.B }}>B {Math.round(now.B * 100)}%</b> · <b style={{ color: TYPE_COLOR.C }}>C {Math.round(now.C * 100)}%</b>
              </span>
            )
          )}
        </div>
      </section>
<section className="card markers-card" aria-labelledby="mk-h">
        <div className="card-head">
          <div className="card-title">
            <span className="icon-tile stim">
              <HeartPulse size={17} />
            </span>
            <h2 id="mk-h">Organ readouts</h2>
          </div>
        </div>
        <div className="card-body gauges">
          <Gauge icon={<Activity size={16} />} label="Laryngeal EMG" value={m ? m.emgUv : 0} max={FULL.emgUv * 1.3} text={m ? `${m.emgUv.toFixed(0)} µV` : '—'} color={TYPE_COLOR.A} why="A motor fibers reaching the larynx" />
          <Gauge icon={<HeartPulse size={16} />} label="Heart rate" value={m ? -m.hrPct : 0} max={FULL.hrDropPct * 1.3} text={m ? `${m.hrPct > -0.05 ? '0' : m.hrPct.toFixed(1)} %` : '—'} color={TYPE_COLOR.B} why="B fibers reaching the heart" />
          <Gauge icon={<Wind size={16} />} label="Breathing interval" value={m ? m.breathPct : 0} max={FULL.breathPct * 1.3} text={m ? `+${m.breathPct.toFixed(0)} %` : '—'} color={TYPE_COLOR.C} why="C afferents reaching the brainstem" />
          <p className="note">Read-outs follow animal studies that use them to tell which fibers a setting engages (Chang 2020). Their sizes are illustrative, and each subject has its own gains.</p>
        </div>
      </section>


      </div>
      <div className="vcol">
{!hidden('nerve') && <NervePanel nerve={nerve} rec={rec} config={s.config} stale={stale} />}
<section className="card ecap-card" aria-labelledby="ecap-h">
        <div className="card-head">
          <div className="card-title">
            <span className="icon-tile sense">
              <Activity size={17} />
            </span>
            <h2 id="ecap-h">Recorded eCAP, 3 cm toward the organs</h2>
          </div>
          <div className="card-actions">
            <Seg label="Sweeps averaged" value={s.sweeps} options={SWEEPS} onChange={(sweeps) => set({ sweeps })} format={(v) => `${v}×`} />
          </div>
        </div>
        <div className="card-body ecap-body">
          {traces ? (
            <>
              <Chart series={[{ name: 'eCAP', y: traces.fast.uv, color: 'var(--trace)', width: 1.4 }]} x0={FAST_MS[0]} x1={FAST_MS[1]} xLabel="Time after the pulse starts (ms)" yLabel="Fast fibers (µV)" bands={hidden('guides') ? [] : [band('A'), band('B')]} yRange={eRange(traces.fast.uv, (settled(waveform) + 0.25) / (FAST_MS[1] - FAST_MS[0]))} height={180} />
              <Chart series={[{ name: 'eCAP', y: traces.slow.uv, color: 'var(--trace)', width: 1.4 }]} x0={SLOW_MS[0]} x1={SLOW_MS[1]} xLabel="Time after the pulse starts (ms)" yLabel="Slow fibers (µV)" bands={hidden('guides') ? [] : [band('C')]} yRange={eRange(traces.slow.uv, 0)} height={150} />
              <p className="note">Averaging {s.sweeps} sweeps.{!hidden('guides') && ' Shaded windows show where each type’s volley is expected from conduction speed.'} The deflection while the pulse is on is the stimulus artifact; the scale ignores it.</p>
            </>
          ) : (
            <p className="note">Simulating…</p>
          )}
        </div>
      </section>
{!hidden('recruitment') && (
<section className="card recruit-card" aria-labelledby="rec-h">
        <div className="card-head">
          <div className="card-title">
            <span className="icon-tile beta">
              <Activity size={17} />
            </span>
            <h2 id="rec-h">Recruitment</h2>
          </div>
          <div className="card-actions">
            <Seg label="Which spikes" value={dir} options={DIRECTIONS.map((d) => d.id)} onChange={setDir} format={(v) => DIRECTIONS.find((d) => d.id === v)!.label} />
          </div>
        </div>
        <div className="card-body">
          {curves ? (
            <RecruitChart
              amps={AMPS}
              at={s.amplitude}
              label="Share of each fiber type"
              curves={[
                { name: 'A', color: TYPE_COLOR.A, y: curves.A },
                { name: 'B', color: TYPE_COLOR.B, y: curves.B },
                { name: 'C', color: TYPE_COLOR.C, y: curves.C },
              ]}
            />
          ) : (
            <p className="note">Simulating…</p>
          )}
          <p className="note">The dashed line is the current amplitude. A curve that falls again is block: spikes start under the cuff but are stopped before they leave it.</p>
        </div>
      </section>
)}

      </div>
    </div>
  )
}

/** y range for an eCAP plot, ignoring the first `skip` of the window so the artifact is clipped and the volleys stay readable. */
function eRange(uv: Float64Array, skip: number): [number, number] {
  let lo = -5,
    hi = 5
  const n = uv.length
  const from = Math.floor(n * skip)
  for (let i = from; i < n; i++) {
    lo = Math.min(lo, uv[i])
    hi = Math.max(hi, uv[i])
  }
  const pad = (hi - lo) * 0.12
  return [lo - pad, hi + pad]
}

function Gauge({ icon, label, value, max, text, color, why }: { icon: ReactNode; label: string; value: number; max: number; text: string; color: string; why: string }) {
  return (
    <div className="gauge">
      <div className="gauge-top">
        <span className="gauge-label">
          {icon}
          {label}
        </span>
        <b className="mono" style={{ color }}>
          {text}
        </b>
      </div>
      <div className="bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.max(0, value)} aria-valuetext={text}>
        <i style={{ width: `${Math.min(100, (100 * Math.max(0, value)) / max)}%`, background: color }} />
      </div>
      <small>{why}</small>
    </div>
  )
}

/** A small drawing of the current waveform, to scale in time. */
function PulseSketch({ shape, width, decay, preAmp, preWidth, amplitude }: { shape: Shape; width: number; decay: number; preAmp: number; preWidth: number; amplitude: number }) {
  const W = 260,
    H = 64,
    mid = 14
  const total = shape === 'prepulse' ? preWidth + width + 0.3 : shape === 'quasiTrap' ? width + 5 * decay + 0.2 : width + 0.4
  const X = (t: number) => 8 + (t / total) * (W - 16)
  const Y = (frac: number) => mid + frac * (H - mid - 8) // cathodic drawn downward
  let d = `M0,${mid}L${X(0)},${mid}`
  if (shape === 'rect') d += `L${X(0)},${Y(1)}L${X(width)},${Y(1)}L${X(width)},${mid}L${W},${mid}`
  else if (shape === 'quasiTrap') {
    d += `L${X(0)},${Y(1)}L${X(width)},${Y(1)}`
    for (let t = 0; t <= 5 * decay; t += decay / 8) d += `L${X(width + t)},${Y(Math.exp(-t / decay))}`
    d += `L${W},${mid}`
  } else {
    const p = Math.max(-0.5, Math.min(0.9, preAmp / amplitude))
    d += `L${X(0)},${Y(p)}L${X(preWidth)},${Y(p)}L${X(preWidth)},${Y(1)}L${X(preWidth + width)},${Y(1)}L${X(preWidth + width)},${mid}L${W},${mid}`
  }
  return (
    <svg className="pulse-sketch" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Pulse shape drawing: cathodic current drawn downward">
      <line x1={0} x2={W} y1={mid} y2={mid} stroke="var(--line)" />
      <path d={d} fill="none" stroke="var(--stim)" strokeWidth={2} strokeLinejoin="round" />
      <text x={W - 4} y={10} textAnchor="end" className="sketch-label">
        {total.toFixed(2)} ms shown
      </text>
    </svg>
  )
}
