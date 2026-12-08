import { useMemo, useState, type ReactNode } from 'react'
import { Activity, CalendarRange, Eye, Minus, Plus, Radar, Zap } from 'lucide-react'
import { useLab, useTick } from '../app/lab'
import { FS, LANE, type Side } from '../sim/model'
import { rowNamed, rowsFor, type Row } from '../dsp/store'
import { peak, welch } from '../dsp/spectrum'
import { FEATURE_NAME, FEATURE_UNIT, median, type DetectorSettings, type Feature } from '../dsp/seizure'
import { PRACTICAL_LATENCY_S, SCORE_MAX_S, detectorRow as rowOf, scoreDetector, trueSeizures } from '../dsp/detectorScore'
import { FOLLOW_UP, THERAPY_NAME, medianReduction, personCurve, type Therapy } from '../sim/longterm'
import { Chart } from './Chart'
import { ToolHead } from './panels'
import { clock } from './Traces'

const color = { beta: 'var(--beta)', sense: 'var(--sense)', primary: 'var(--primary)', stim: 'var(--stim)', muted: 'var(--muted)' }
const SEIZURE_BAND = 'color-mix(in srgb, var(--beta) 13%, transparent)'

/** Detector channels: adjacent and sandwich pairs on each lead. */
const DETECT_ROWS: Row[] = (['L', 'R'] as Side[]).flatMap((side) => [...rowsFor('Adjacent pairs'), ...rowsFor('Sandwich pairs')].filter((r) => r.side === side))
const contactsOf = (r: Row) => ({ side: r.side, a: r.a % 4, b: r.b % 4 })

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

function NeedsEpilepsy({ children }: { children: ReactNode }) {
  const l = useLab()
  if (l.config.disorder === 'epilepsy') return <>{children}</>
  return (
    <div className="tool-body">
      <p className="note" style={{ marginTop: 0 }}>
        This tool needs the focal epilepsy patient.
      </p>
      <button className="btn" onClick={() => l.change({ disorder: 'epilepsy' }, 'Condition: epilepsy')}>
        Switch to focal epilepsy
      </button>
    </div>
  )
}

function RevealButton() {
  const l = useLab()
  if (l.exam) return null
  return (
    <button className="btn ghost" aria-pressed={l.revealed} onClick={() => l.setRevealed(!l.revealed)}>
      <Eye size={14} /> {l.revealed ? 'Hide true seizures' : 'Show true seizures'}
    </button>
  )
}

const bandsFor = (seizures: [number, number][], end: number, label = true) =>
  seizures.map(([a, b], i) => ({ from: (a - end) / FS, to: (b - end) / FS, color: SEIZURE_BAND, label: label && i === seizures.length - 1 ? 'true seizure' : undefined, labelColor: 'var(--beta)' }))

/** The feature's name inside a sentence: lower case, but the unit keeps its capital. */
const featurePhrase = (f: Feature) => (f === 'band' ? '3–9 Hz amplitude' : 'line length')

export function SeizurePanel() {
  const l = useLab()
  useTick(l.signals, 1000)
  const epilepsy = l.config.disorder === 'epilepsy'
  const end = l.viewEnd(),
    span = Math.max(0, Math.min(60 * FS, end - l.signals.start)),
    from = end - span
  const row = rowNamed(l.focus) ?? rowNamed('L 0–2')!
  const other = rowNamed((row.side === 'L' ? 'R' : 'L') + row.name.slice(1))
  const step = FS / 2
  const measure = (r: Row) => {
    const out: number[] = []
    for (let t = from + FS; t <= end; t += step) {
      const x = l.signals.range(t - FS, t, r)
      out.push(Math.sqrt(x.reduce((a, v) => a + v * v, 0) / Math.max(1, x.length)))
    }
    return out
  }
  const rms = epilepsy && span >= 4 * FS ? measure(row) : []
  const rmsOther = epilepsy && span >= 4 * FS && other ? measure(other) : []
  const typical = median(rms),
    typicalOther = median(rmsOther)
  // The dominant frequency only means something while the rhythm stands out from the background. It is read
  // from whichever lead stands out more, so a seizure that starts on the other side is not missed.
  const dominant = rms.map((v, k) => {
    const t = from + FS + k * step
    const mine = v / typical,
      theirs = other && rmsOther.length ? rmsOther[k] / typicalOther : 0
    if (!(Math.max(mine, theirs) > 2.5) || t - 2 * FS < l.signals.start) return NaN
    return peak(welch(l.signals.range(t - 2 * FS, t, theirs > mine ? other! : row), 256), 2, 30).hz
  })
  const seizures = epilepsy ? trueSeizures(l.signals, from, end) : []
  const log = epilepsy && l.revealed ? trueSeizures(l.signals, l.signals.start, end) : []
  const describe = ([a, b]: [number, number]) => {
    const onsetSide: Side = l.signals.at(a, LANE.seizureL) > 0 ? 'L' : 'R'
    const r = rowNamed(onsetSide + row.name.slice(1))!
    const fast = b - a > 4 * FS ? peak(welch(l.signals.range(a, a + 3 * FS, r), 256), 12, 30).hz : NaN
    const late = b - a > 8 * FS ? peak(welch(l.signals.range(b - 4 * FS, b, r), 512), 2, 12).hz : NaN
    return { onsetSide, fast, late, seconds: (b - a) / FS, ongoing: b >= end }
  }
  const x0 = -(rms.length - 1) * (step / FS)
  return (
    <div className="tool">
      <ToolHead icon={<Activity size={15} />} tone="beta" title={`Seizure overview · ${row.name}${other ? ' and ' + other.name : ''}`}>
        {epilepsy && <RevealButton />}
      </ToolHead>
      <NeedsEpilepsy>
        <div className="tool-body">
          {rms.length >= 2 ? (
            <>
              <Chart
                series={[
                  { name: row.name, y: rms, color: color.primary, width: 2, fill: true },
                  ...(other ? [{ name: other.name, y: rmsOther, color: color.sense, width: 1.6 }] : []),
                ]}
                x0={x0}
                x1={0}
                bands={l.revealed ? bandsFor(seizures, end) : []}
                xLabel="Seconds before now"
                yLabel="Amplitude, 1 s RMS (µV)"
                height={170}
                unit="s"
              />
              <Chart
                series={[{ name: 'dominant frequency, stronger lead', y: dominant, color: color.beta, width: 2.2 }]}
                x0={x0}
                x1={0}
                yRange={[0, 30]}
                bands={l.revealed ? bandsFor(seizures, end, false) : []}
                xLabel="Seconds before now"
                yLabel="Dominant frequency while amplitude is high (Hz)"
                height={150}
                unit="s"
              />
            </>
          ) : (
            <p className="note">Recording… the overview fills over the next few seconds.</p>
          )}
          {l.revealed && (
            <ol className="fus-log" aria-label="True seizures in the buffer">
              {log.length === 0 && <li>No seizure in the last five minutes yet.</li>}
              {log.map((s) => {
                const d = describe(s)
                return (
                  <li key={s[0]}>
                    <b>{clock(s[0])}</b> · starts {d.onsetSide === 'L' ? 'left' : 'right'}
                    {d.ongoing ? ' · ongoing' : ` · ${d.seconds.toFixed(0)} s`}
                    {Number.isFinite(d.fast) ? ` · onset ${d.fast.toFixed(0)} Hz` : ''}
                    {Number.isFinite(d.late) ? ` → ${d.late.toFixed(1)} Hz before it ends` : ''}
                  </li>
                )
              })}
            </ol>
          )}
          <p className="note">
            Amplitude of the analysed pair (click a trace to change it) and the same pair on the other lead. The frequency line follows whichever lead stands out more, and appears only while the rhythm is well above the background. Seizures here come every minute or so; real seizures are usually days or weeks apart.
          </p>
        </div>
      </NeedsEpilepsy>
    </div>
  )
}

function Stepper({ label, value, text, onStep, min, max }: { label: string; value: number; text: string; onStep: (d: number) => void; min: number; max: number }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button className="icon-btn" aria-label={`Decrease ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onStep(-1)}>
        <Minus size={15} />
      </button>
      <output aria-live="polite">{text}</output>
      <button className="icon-btn" aria-label={`Increase ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onStep(1)}>
        <Plus size={15} />
      </button>
    </div>
  )
}

const THRESHOLD: Record<Feature, { step: number; min: number; max: number; start: number; digits: number }> = {
  linelength: { step: 25, min: 25, max: 3000, start: 300, digits: 0 },
  band: { step: 0.5, min: 0.5, max: 60, start: 4, digits: 1 },
}

export function DetectorPanel() {
  const l = useLab()
  useTick(l.signals, 1000)
  const d = l.config.detector
  const set = (patch: Partial<DetectorSettings>, label: string) => l.change({ detector: patch }, label)
  const end = l.viewEnd()
  const ready = l.config.disorder === 'epilepsy' && end - l.signals.start >= 8 * FS
  const score = ready ? scoreDetector(l.signals, end) : null
  const t = THRESHOLD[d.feature]
  const shown = score ? Math.min(score.feature.length, 60 * FS) : 0
  const offset = score ? score.feature.length - shown : 0
  const seizures = score ? trueSeizures(l.signals, end - shown, end) : []
  const e = score?.evaluation
  return (
    <div className="tool">
      <ToolHead icon={<Radar size={15} />} tone="sense" title={`Seizure detector · ${rowOf(d).name}`}>
        {l.config.disorder === 'epilepsy' && <RevealButton />}
      </ToolHead>
      <NeedsEpilepsy>
        <div className="tool-body">
          <div className="fields">
            <label className="select">
              Channel
              <select aria-label="Detector channel" value={rowOf(d).name} onChange={(ev) => set(contactsOf(rowNamed(ev.target.value)!), 'Detector channel ' + ev.target.value)}>
                {DETECT_ROWS.map((r) => (
                  <option key={r.name}>{r.name}</option>
                ))}
              </select>
            </label>
            <div className="seg" role="group" aria-label="Detector feature">
              {(['linelength', 'band'] as Feature[]).map((f) => (
                <button key={f} aria-pressed={d.feature === f} onClick={() => f !== d.feature && set({ feature: f, threshold: THRESHOLD[f].start }, 'Detector feature: ' + featurePhrase(f))}>
                  {FEATURE_NAME[f]}
                </button>
              ))}
            </div>
          </div>
          <div className="fields" style={{ marginTop: 12 }}>
            <label>
              Threshold
              <Stepper
                label="Threshold"
                value={d.threshold}
                min={t.min}
                max={t.max}
                text={`${d.threshold.toFixed(t.digits)} ${FEATURE_UNIT[d.feature]}`}
                onStep={(k) => {
                  const v = Math.min(t.max, Math.max(t.min, Math.round((d.threshold + k * t.step) / t.step) * t.step))
                  set({ threshold: v }, `Detector threshold ${v.toFixed(t.digits)} ${FEATURE_UNIT[d.feature]}`)
                }}
              />
            </label>
            <label className="select">
              Window
              <select aria-label="Feature window" value={d.window} onChange={(ev) => set({ window: +ev.target.value }, `Detector window ${ev.target.value} s`)}>
                {[0.5, 1, 2].map((v) => (
                  <option key={v} value={v}>
                    {v} s
                  </option>
                ))}
              </select>
            </label>
            <label className="select">
              Persistence
              <select aria-label="Persistence" value={d.persistence} onChange={(ev) => set({ persistence: +ev.target.value }, `Detector persistence ${ev.target.value} s`)}>
                {[0.25, 0.5, 1, 1.5, 2, 3].map((v) => (
                  <option key={v} value={v}>
                    {v} s
                  </option>
                ))}
              </select>
            </label>
          </div>
          {score && shown >= 2 * FS ? (
            <Chart
              series={[
                { name: FEATURE_NAME[d.feature], y: score.feature.subarray(offset), color: color.sense, width: 1.8, fill: true },
                { name: 'threshold', y: [d.threshold, d.threshold], color: color.stim, dashed: true, width: 1.5 },
              ]}
              x0={-shown / FS}
              x1={0}
              bands={l.revealed ? bandsFor(seizures, end) : []}
              vlines={score.detections.filter((k) => k >= offset).map((k) => ({ at: (k - offset - shown) / FS, label: 'detect' }))}
              xLabel="Seconds before now"
              yLabel={`${FEATURE_NAME[d.feature]} (${FEATURE_UNIT[d.feature]}), replayed with these settings`}
              height={190}
              unit="s"
              zero
            />
          ) : (
            <p className="note">Recording… the detector replay appears after a few seconds.</p>
          )}
          {e && score && (
            <div className="metrics">
              <div className={'metric' + (e.missed ? ' warn' : '')}>
                <small>Seizures caught</small>
                <b>
                  {e.caught}
                  <em>of {e.seizures}</em>
                </b>
              </div>
              <div className={'metric' + (e.falseAlarms > 1 ? ' warn' : '')}>
                <small>False alarms</small>
                <b>{e.falseAlarms}</b>
              </div>
              <div className={'metric' + (median(e.latencies) > PRACTICAL_LATENCY_S ? ' warn' : '')}>
                <small>Median delay</small>
                <b>
                  {e.latencies.length ? median(e.latencies).toFixed(1) : '—'}
                  <em>s after onset</em>
                </b>
              </div>
              <div className="metric">
                <small>Scored since last change</small>
                <b>{mmss(score.seconds)}</b>
              </div>
            </div>
          )}
          <p className="note">
            The detector runs on one bipolar pair: it averages the feature over the window and fires when it stays above the threshold for the persistence time. The chart replays the recording with the current settings. Seizures are scored against the simulator’s true seizure times, over the time since the settings last changed (up to {SCORE_MAX_S / 60} minutes); in practice clinicians review the recordings the device stores.
            {l.config.responsive.on ? ' Responsive stimulation is on: its bursts appear in this recording.' : ''}
          </p>
        </div>
      </NeedsEpilepsy>
    </div>
  )
}

/** Scheduled ANT stimulation in the pivotal trial: one minute on, five minutes off. */
const ANT_DUTY = 1 / 6

export function ResponsivePanel() {
  const l = useLab()
  useTick(l.signals, 1000)
  const r = l.config.responsive,
    d = l.config.detector
  const end = l.viewEnd(),
    span = Math.max(0, Math.min(60 * FS, end - l.signals.start))
  const lane = d.side === 'L' ? LANE.stimL : LANE.stimR
  const series = Float64Array.from({ length: span }, (_, i) => l.signals.at(end - span + i, lane))
  const longSpan = Math.max(0, Math.min(SCORE_MAX_S * FS, end - l.signals.start))
  let on = 0,
    bursts = 0
  for (let i = end - longSpan; i < end; i++) {
    const v = l.signals.at(i, lane) > 0
    if (v) on++
    if (v && !(l.signals.at(i - 1, lane) > 0)) bursts++
  }
  const seizures = l.config.disorder === 'epilepsy' ? trueSeizures(l.signals, end - longSpan, end) : []
  // Seizures that began and ended with responsive stimulation already on.
  const onFor = l.signals.settledFor(end, (c) => c.responsive.on)
  const missedSinceOn = seizures.filter(([a, b]) => b < end && a >= end - onFor).length
  const ended = seizures.filter(([a, b]) => b < end && b - a < 13.5 * FS).length
  return (
    <div className="tool">
      <ToolHead icon={<Zap size={15} />} tone="stim" title={`Responsive stimulation · ${d.side === 'L' ? 'left' : 'right'} lead`}>
        {l.config.disorder === 'epilepsy' && <RevealButton />}
      </ToolHead>
      <NeedsEpilepsy>
        <div className="tool-body">
          <div className="fields">
            <div className="seg" role="group" aria-label="Responsive stimulation">
              {[false, true].map((v) => (
                <button key={String(v)} aria-pressed={r.on === v} onClick={() => l.change({ responsive: { on: v } }, 'Responsive stimulation ' + (v ? 'on' : 'off'))}>
                  {v ? 'On' : 'Off'}
                </button>
              ))}
            </div>
            <label>
              Amplitude
              <Stepper
                label="Burst amplitude"
                value={r.amplitude}
                min={0.5}
                max={6}
                text={`${r.amplitude.toFixed(1)} mA`}
                onStep={(k) => {
                  const v = Math.min(6, Math.max(0.5, r.amplitude + 0.5 * k))
                  l.change({ responsive: { amplitude: v } }, `Burst amplitude ${v.toFixed(1)} mA`)
                }}
              />
            </label>
            <label className="select">
              Burst
              <select aria-label="Burst length" value={r.burst} onChange={(ev) => l.change({ responsive: { burst: +ev.target.value } }, `Burst length ${ev.target.value} s`)}>
                {[0.1, 0.2, 0.5].map((v) => (
                  <option key={v} value={v}>
                    {v * 1000} ms
                  </option>
                ))}
              </select>
            </label>
          </div>
          {span >= 2 * FS ? (
            <Chart
              series={[{ name: 'burst amplitude', y: series, color: color.stim, width: 1.6, fill: true }]}
              x0={-span / FS}
              x1={0}
              yRange={[0, Math.max(1, r.amplitude) * 1.2]}
              bands={l.revealed ? bandsFor(trueSeizures(l.signals, end - span, end), end) : []}
              xLabel="Seconds before now"
              yLabel={`Delivered on the ${d.side === 'L' ? 'left' : 'right'} lead (mA)`}
              height={150}
              unit="s"
            />
          ) : (
            <p className="note">Recording…</p>
          )}
          <div className="metrics">
            <div className="metric stim">
              <small>Bursts, last {mmss(longSpan / FS)}</small>
              <b>{bursts}</b>
            </div>
            <div className="metric stim">
              <small>Time stimulating</small>
              <b>
                {longSpan ? ((100 * on) / longSpan).toFixed(1) : '—'}
                <em>%</em>
              </b>
            </div>
            <div className="metric">
              <small>Scheduled ANT, for comparison</small>
              <b>
                {(100 * ANT_DUTY).toFixed(0)}
                <em>%</em>
              </b>
            </div>
            {l.revealed && (
              <div className="metric">
                <small>Seizures ended early</small>
                <b>
                  {ended}
                  <em>of {seizures.filter(([, b]) => b < end).length}</em>
                </b>
              </div>
            )}
          </div>
          {r.on && bursts === 0 && missedSinceOn > 0 && (
            <p className="note warn">
              No burst during {missedSinceOn === 1 ? 'the last seizure' : `the last ${missedSinceOn} seizures`}: the detector did not fire. It may be on the wrong side or pair, or set too high. Tune it in the Seizure detector lesson.
            </p>
          )}
          <p className="note">
            Each detection by the detector ({rowOf(d).name}, {featurePhrase(d.feature)} above {d.threshold} {FEATURE_UNIT[d.feature]} for {d.persistence} s) triggers a burst at {l.config.stim.frequency} Hz on that lead, then the input is blanked for half a second; up to five bursts per episode. Tune the detector in the Seizure detector lesson. A burst sometimes ends a seizure early here, depending on the patient; in people, most benefit builds over months.
          </p>
        </div>
      </NeedsEpilepsy>
    </div>
  )
}

export function LongTermPanel() {
  const l = useLab()
  const [therapy, setTherapy] = useState<Therapy>('rns')
  const curve = useMemo(() => (l.subject ? personCurve(l.subject, therapy) : []), [l.subject, therapy])
  if (!curve.length) return null
  const months = curve.length - 1
  const medianCurve = Array.from({ length: months + 1 }, (_, m) => 100 * (1 - medianReduction(therapy, m / 12)))
  const yearAvg = (m: number) => curve.slice(Math.max(0, m - 11), m + 1).reduce((a, b) => a + b, 0) / Math.min(12, m + 1)
  const first = 1 - yearAvg(12),
    last = 1 - yearAvg(months)
  return (
    <div className="tool">
      <ToolHead icon={<CalendarRange size={15} />} title="Long-term outcome · this patient">
        <div className="seg" role="group" aria-label="Therapy">
          {(['rns', 'ant'] as Therapy[]).map((t) => (
            <button key={t} aria-pressed={therapy === t} onClick={() => setTherapy(t)}>
              {THERAPY_NAME[t]}
            </button>
          ))}
        </div>
      </ToolHead>
      <div className="tool-body">
        <Chart
          series={[
            { name: 'this patient', y: curve.map((v) => 100 * v), color: color.primary, width: 2 },
            { name: 'published median', y: medianCurve, color: color.muted, dashed: true, width: 1.6 },
          ]}
          x0={0}
          x1={FOLLOW_UP[therapy]}
          yRange={[0, 130]}
          bands={[{ from: 0, to: 0.25, color: 'color-mix(in srgb, var(--muted) 10%, transparent)', label: 'blinded', labelColor: 'var(--muted)' }]}
          xLabel="Years since stimulation began"
          yLabel="Seizures per month, % of baseline"
          height={190}
        />
        <div className="metrics">
          <div className="metric">
            <small>First year</small>
            <b>
              {(100 * first).toFixed(0)}
              <em>% fewer</em>
            </b>
          </div>
          <div className="metric">
            <small>Last year shown</small>
            <b>
              {(100 * last).toFixed(0)}
              <em>% fewer</em>
            </b>
          </div>
          <div className={'metric' + (last < 0.5 ? ' warn' : '')}>
            <small>Responder (≥ 50% fewer)</small>
            <b>{last >= 0.5 ? 'yes' : 'no'}</b>
          </div>
        </div>
        <p className="note">
          The dashed line follows the published median reduction: for scheduled ANT stimulation 40% at the end of the 3-month blinded phase, 41% at 1 year and 69% at 5 years; for responsive stimulation 38% at the end of the blinded phase, 44% at 1 year, 53% at 2 years and 75% at 9 years. After the blinded phase follow-up was open-label, without a control group, and some patients left the studies. This patient’s curve scales the median by their own responsiveness; try New patient to see the spread, including people who barely respond.
        </p>
      </div>
    </div>
  )
}
