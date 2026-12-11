/**
 * The evoked compound action potential (eCAP) seen by a recording cuff further down the nerve,
 * toward the organs. Every fiber whose spike gets out that way adds a short biphasic wave, arriving
 * after the time its conduction velocity needs to cover the distance. Fast A fibers arrive first and
 * together, B fibers next, and C fibers tens of milliseconds later and smeared out, which is how the
 * eCAP is read in animal studies (Chang 2020; Jayaprakash 2023).
 */
import { velocity } from './fibers'
import type { Nerve } from './nerve'
import type { Recruitment } from './population'
import { rng } from './nerve'
import { currentAt, type Waveform } from './waveform'

/** Distance from the stimulating cuff to the recording cuff, cm. */
export const RECORD_DISTANCE = 3
/**
 * Size of each type's full volley at the recording cuff, µV (illustrative). The C volley is tiny and
 * smeared, so it is only seen clearly after averaging many sweeps, as in the animal studies.
 */
export const FULL_UV = { A: 300, B: 60, C: 15 } as const
export const NOISE_UV = 1.5
/** Artifact size per µA of stimulus current, µV. */
export const ARTIFACT_UV_PER_UA = 0.006
/** Display windows, ms: the fast window holds A and B; the slow one holds C. */
export const FAST_MS = [0, 6] as const
export const SLOW_MS = [15, 80] as const

export interface Trace {
  t: Float64Array
  uv: Float64Array
}

/** Arrival time at the recording cuff, ms, for a fiber of given diameter. */
export function latency(kind: 'myelinated' | 'unmyelinated', diameter: number) {
  return 0.1 + (RECORD_DISTANCE / velocity({ kind, diameter })) * 10 // cm ÷ (m/s) = 10 ms
}

const biphasic = (x: number) => -x * Math.exp(0.5 - 0.5 * x * x) // peak ±1 at x = ∓1

export function ecap(
  nerve: Nerve,
  rec: Recruitment,
  amplitude: number,
  window: readonly [number, number],
  opts: {
    samples?: number
    /** Noise of one sweep, µV, and how many sweeps are averaged (noise falls as 1/√sweeps). */
    noise?: number
    sweeps?: number
    seed?: number
    /** When the main pulse starts (after any prepulse), ms. */
    pulseStart?: number
    /** The stimulus, for its artifact: the recording follows the stimulus current, then settles. */
    waveform?: Waveform
  } = {},
): Trace {
  const samples = opts.samples ?? 600
  const [t0, t1] = window
  const t = new Float64Array(samples)
  const uv = new Float64Array(samples)
  for (let i = 0; i < samples; i++) t[i] = t0 + ((t1 - t0) * i) / (samples - 1)
  // Weight each fiber by its share of its type and by its diameter (bigger fibers, bigger currents).
  const weightTotal = { A: 0, B: 0, C: 0 }
  for (const f of nerve.fibers) weightTotal[f.type] += f.share * f.diameter
  nerve.fibers.forEach((f, i) => {
    if (!rec.fibers[i].down) return
    const at = (opts.pulseStart ?? 0) + latency(f.kind, f.diameter)
    // Each sampled fiber stands for many of similar size, so its wave is spread in time, and more
    // so the further it has travelled (temporal dispersion).
    const sigma = (f.kind === 'myelinated' ? 0.06 : 0.5) + 0.08 * at
    if (at < t0 - 5 * sigma || at > t1 + 5 * sigma) return
    const a = (FULL_UV[f.type] * f.share * f.diameter) / weightTotal[f.type] / 2
    for (let s = 0; s < samples; s++) uv[s] += a * biphasic((t[s] - at) / sigma)
  })
  // Stimulus artifact: the recording follows the stimulus current (shrunk by the distance and the
  // recording's differential pair), then settles with a short tail.
  const w = opts.waveform ?? { shape: 'rect', width: 0.1 }
  let tail = 0
  let last = 0
  for (let s = 0; s < samples; s++) {
    const i = -currentAt(w, t[s], amplitude)
    if (Math.abs(i) > 0) {
      tail = i
      last = t[s]
      uv[s] += ARTIFACT_UV_PER_UA * i
    } else if (last > 0 || t[s] > 0) uv[s] += ARTIFACT_UV_PER_UA * tail * Math.exp(-(t[s] - last) / 0.05)
  }
  const noise = (opts.noise ?? NOISE_UV) / Math.sqrt(Math.max(1, opts.sweeps ?? 1))
  if (noise > 0) {
    const r = rng(opts.seed ?? nerve.seed + 1)
    for (let s = 0; s < samples; s++) {
      const u = Math.max(1e-12, r())
      uv[s] += noise * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
    }
  }
  return { t, uv }
}
