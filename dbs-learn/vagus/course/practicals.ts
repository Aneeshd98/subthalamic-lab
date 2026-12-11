/**
 * Module practicals, graded against the simulation's hidden truth. Each runs on a subject the
 * learner has not seen, with the parts of the lab that would give the answer away hidden.
 */
import type { Hidden } from '../ui/FreeLab'
import type { Settings } from '../app/settings'
import { MAX_AMP, MIN_AMP, waveformOf } from '../app/settings'
import type { Config } from '../sim/electrode'
import { markers, type Markers } from '../sim/markers'
import type { Nerve } from '../sim/nerve'
import { recruit, type Response } from '../sim/population'
import type { Waveform } from '../sim/waveform'

/** The lab's marker thresholds: the smallest response that counts as "present". */
export const MARK = { emgUv: 50, hrPct: 2, breathPct: 5 } as const
export type Marker = 'emg' | 'hr' | 'breath'
const value = (m: Markers, k: Marker) => (k === 'emg' ? m.emgUv : k === 'hr' ? -m.hrPct : m.breathPct)
const level = (k: Marker) => (k === 'emg' ? MARK.emgUv : k === 'hr' ? MARK.hrPct : MARK.breathPct)

/** Amplitudes (µA) the graders scan: 2% steps over the stimulator's range. */
export const SCAN: number[] = (() => {
  const out: number[] = []
  for (let a = MIN_AMP; a <= MAX_AMP; a *= 1.02) out.push(a)
  return out
})()

/** Lowest amplitude at which a marker reaches the lab's threshold, or Infinity within the range. */
export function markerThreshold(nerve: Nerve, responses: Response[], k: Marker): number {
  for (const a of SCAN) if (value(markers(nerve, recruit(nerve, responses, a)), k) >= level(k)) return a
  return Infinity
}

export interface GradeContext {
  nerve: Nerve
  settings: Settings
  /** Responses for the learner's current setting. */
  responses: Response[]
  /** Numbers the learner typed, by input id. */
  values: Record<string, number>
  /** Responses of this subject for any other setting (simulated on demand). */
  table: (config: Config, w: Waveform) => Promise<Response[]>
}
export interface Result {
  pass: boolean
  message: string
}
export interface Practical {
  title: string
  brief: string
  steps: string[]
  /** The hidden subject and where the lab starts. */
  preset: Partial<Settings>
  hide: Hidden[]
  inputs?: { id: string; label: string; unit: string }[]
  grade: (c: GradeContext) => Promise<Result>
}

const within = (guess: number, truth: number, tol: number) => Number.isFinite(guess) && guess > 0 && Math.abs(Math.log(guess / truth)) <= Math.log(1 + tol)
const ma = (ua: number) => (ua / 1000).toFixed(2) + ' mA'
const HIDE_ALL: Hidden[] = ['recruitment', 'nerve', 'active', 'guides', 'subject']

const share = (nerve: Nerve, fibers: { up: boolean; down: boolean }[], type: 'A' | 'B' | 'C', dir: 'up' | 'down') => {
  let on = 0,
    all = 0
  nerve.fibers.forEach((f, i) => {
    if (f.type !== type) return
    all += f.share
    if (fibers[i][dir]) on += f.share
  })
  return on / all
}

export const practicals = {
  fibers: {
    title: 'Read a mixed nerve',
    brief: 'Find a setting whose recording shows A and B volleys travelling toward the organs, with no C volley at all.',
    steps: [
      'The fiber counts, the nerve view and the expected-latency windows are hidden. Use the eCAP only.',
      'Raise the current until a fast volley appears, then until a second, later volley joins it in the fast trace.',
      'Check the slow trace at 64× averaging: there must be no C volley. Then verify.',
    ],
    preset: { seed: 111, config: 'monopolar', shape: 'rect', width: 0.1, amplitude: 200, sweeps: 16 },
    hide: HIDE_ALL,
    grade: async ({ nerve, settings, responses }) => {
      const r = recruit(nerve, responses, settings.amplitude)
      const a = share(nerve, r.fibers, 'A', 'down'),
        b = share(nerve, r.fibers, 'B', 'down'),
        c = share(nerve, r.fibers, 'C', 'down')
      const pct = (v: number) => Math.round(v * 100) + '%'
      const got = `At ${ma(settings.amplitude)}, A ${pct(a)}, B ${pct(b)} and C ${pct(c)} of fibers were sending spikes toward the organs.`
      if (c > 0.02) return { pass: false, message: `${got} C fibers are already firing; lower the current.` }
      if (a < 0.6) return { pass: false, message: `${got} Fewer than 60% of A fibers reach the recording; the A volley should be large.` }
      if (b < 0.5) return { pass: false, message: `${got} The B volley needs at least half of the B fibers; raise the current a little.` }
      return { pass: true, message: `${got} Both fast volleys, no slow one.` }
    },
  },
  recruitment: {
    title: 'Measure a strength–duration pair',
    brief: 'Find this subject’s laryngeal EMG threshold (the lowest current giving at least 50 µV) with a square pulse of 0.1 ms, and again with 0.5 ms.',
    steps: [
      'Keep the cuff monopolar and the pulse square. Set the width to 0.1 ms.',
      'Raise the current until the laryngeal EMG first reads 50 µV or more. Use the ± buttons (10% steps) near the threshold.',
      'Repeat at 0.5 ms, then enter both thresholds. Each must be within 20% of the true value.',
    ],
    preset: { seed: 202, config: 'monopolar', shape: 'rect', width: 0.1, amplitude: 100, sweeps: 16 },
    hide: HIDE_ALL,
    inputs: [
      { id: 'short', label: 'EMG threshold at 0.1 ms', unit: 'mA' },
      { id: 'long', label: 'EMG threshold at 0.5 ms', unit: 'mA' },
    ],
    grade: async ({ nerve, values, table }) => {
      const t1 = markerThreshold(nerve, await table('monopolar', { shape: 'rect', width: 0.1 }), 'emg')
      const t5 = markerThreshold(nerve, await table('monopolar', { shape: 'rect', width: 0.5 }), 'emg')
      const g1 = values.short * 1000,
        g5 = values.long * 1000
      const ok1 = within(g1, t1, 0.2),
        ok5 = within(g5, t5, 0.2)
      const detail = `True thresholds: ${ma(t1)} at 0.1 ms and ${ma(t5)} at 0.5 ms; the longer pulse needs ${Math.round((1 - t5 / t1) * 100)}% less current.`
      if (ok1 && ok5) return { pass: true, message: `Both within 20%. ${detail}` }
      return { pass: false, message: `${!ok1 ? 'The 0.1 ms threshold is off by more than 20%. ' : ''}${!ok5 ? 'The 0.5 ms threshold is off by more than 20%. ' : ''}Step the current in small increments around where the EMG first reaches 50 µV.` }
    },
  },
  reading: {
    title: 'An unknown subject',
    brief: 'With a monopolar cuff and 0.5 ms square pulses, find the threshold of each organ readout: EMG of 50 µV (A), a heart-rate drop of 2% (B) and a breathing-interval rise of 5% (C).',
    steps: [
      'Everything that shows the fibers directly is hidden. Use the organ readouts.',
      'Sweep the current up slowly. Note the lowest current at which each readout first reaches its threshold.',
      'Enter the three thresholds. Each must be within 25% of the true value.',
    ],
    preset: { seed: 303, config: 'monopolar', shape: 'rect', width: 0.5, amplitude: 100, sweeps: 16 },
    hide: HIDE_ALL,
    inputs: [
      { id: 'emg', label: 'EMG threshold (A)', unit: 'mA' },
      { id: 'hr', label: 'Heart-rate threshold (B)', unit: 'mA' },
      { id: 'breath', label: 'Breathing threshold (C)', unit: 'mA' },
    ],
    grade: async ({ nerve, values, table }) => {
      const r = await table('monopolar', { shape: 'rect', width: 0.5 })
      const truth = { emg: markerThreshold(nerve, r, 'emg'), hr: markerThreshold(nerve, r, 'hr'), breath: markerThreshold(nerve, r, 'breath') }
      const names = { emg: 'EMG', hr: 'heart rate', breath: 'breathing' }
      const off = (Object.keys(truth) as Marker[]).filter((k) => !within(values[k] * 1000, truth[k], 0.25))
      const detail = `True thresholds: EMG ${ma(truth.emg)}, heart rate ${ma(truth.hr)}, breathing ${ma(truth.breath)}.`
      if (!off.length) return { pass: true, message: `All three within 25%. ${detail} C needed ${(truth.breath / truth.emg).toFixed(0)} times the A current.` }
      return { pass: false, message: `Off by more than 25%: ${off.map((k) => names[k]).join(', ')}. Sweep up slowly and note the first current at which each readout reaches its threshold.` }
    },
  },
  prepulse: {
    title: 'Quiet the nearest fibers',
    brief: 'Use a depolarizing prepulse to raise the laryngeal EMG threshold by at least 12% compared with the same main pulse alone, without the prepulse firing fibers by itself.',
    steps: [
      'Choose Prepulse. Pick a positive (depolarizing) prepulse current and a length.',
      'The grader compares the EMG threshold of your waveform with the threshold of the same main pulse without a prepulse, on your cuff wiring.',
      'If the EMG appears at the lowest current, the prepulse is firing fibers itself: make it weaker or shorter.',
    ],
    preset: { seed: 404, config: 'monopolar', shape: 'rect', width: 0.1, amplitude: 300, sweeps: 16, preAmp: 100, preWidth: 0.5 },
    hide: ['recruitment', 'active', 'subject'],
    grade: async ({ nerve, settings, responses, table }) => {
      const w = waveformOf(settings)
      if (w.shape !== 'prepulse') return { pass: false, message: 'Choose the Prepulse shape first.' }
      if (!(settings.preAmp > 0)) return { pass: false, message: 'A negative prepulse hyperpolarizes the membrane and cannot inactivate sodium channels. Use a positive (depolarizing) prepulse.' }
      const withPre = markerThreshold(nerve, responses, 'emg')
      if (withPre <= SCAN[0]) return { pass: false, message: `A ${settings.preAmp} µA prepulse for ${settings.preWidth} ms fires the laryngeal fibers by itself. Make it weaker or shorter.` }
      const plain = markerThreshold(nerve, await table(settings.config, { shape: 'rect', width: settings.width }), 'emg')
      const rise = withPre / plain - 1
      const msg = `EMG threshold ${ma(plain)} without the prepulse, ${ma(withPre)} with it: ${rise >= 0 ? '+' : ''}${Math.round(rise * 100)}%.`
      if (rise >= 0.12) return { pass: true, message: `${msg} The prepulse inactivated sodium channels in the fibers nearest the cuff.` }
      return { pass: false, message: `${msg} Not yet 12%: try a stronger or longer prepulse, staying below the level that fires by itself.` }
    },
  },
  block: {
    title: 'Heart without the larynx',
    brief: 'Find a setting that slows the heart by at least 5% while the laryngeal EMG stays below 50 µV.',
    steps: [
      'Any wiring and pulse shape are allowed. Think about which wiring stops large fibers’ spikes toward the organs.',
      'The fiber counts are hidden; the 3D nerve is not, so you can watch where spikes stop.',
      'When the heart-rate readout shows a drop of 5% or more and the EMG reads under 50 µV, verify.',
    ],
    preset: { seed: 505, config: 'monopolar', shape: 'rect', width: 0.25, amplitude: 1000, sweeps: 16 },
    hide: ['recruitment', 'active', 'subject'],
    grade: async ({ nerve, settings, responses }) => {
      const m = markers(nerve, recruit(nerve, responses, settings.amplitude))
      const msg = `Heart rate ${m.hrPct.toFixed(1)}%, EMG ${m.emgUv.toFixed(0)} µV.`
      if (m.emgUv >= MARK.emgUv) return { pass: false, message: `${msg} Laryngeal A fibers are still reaching the larynx.` }
      if (-m.hrPct < 5) return { pass: false, message: `${msg} Not enough B fibers are reaching the heart.` }
      return { pass: true, message: `${msg} Cardiac B fibers get through while the laryngeal A fibers are blocked or silent.` }
    },
  },
} satisfies Record<string, Practical>
export type PracticalId = keyof typeof practicals
