/**
 * Organ responses to a train of pulses, used in animal studies to tell which fibers a setting
 * engages (Chang 2020): laryngeal muscle EMG for A motor fibers, a drop in heart rate for cardiac
 * B fibers, and a longer breathing interval for sensory C fibers. Each response grows with the share
 * of its fibers whose spikes reach the organ (or, for sensory fibers, the brain). The sizes are
 * illustrative, not fitted to any study, and every subject has its own gains.
 */
import type { Nerve } from './nerve'
import type { Recruitment } from './population'

export const TRAIN = { frequencyHz: 30, seconds: 10 } as const
export const FULL = { emgUv: 800, hrDropPct: 25, breathPct: 60 } as const

export interface Markers {
  /** Laryngeal EMG, peak-to-peak µV. */
  emgUv: number
  /** Change in heart rate, % (negative = slower). */
  hrPct: number
  /** Change in the interval between breaths, % (positive = slower breathing). */
  breathPct: number
}

export function markers(nerve: Nerve, rec: Recruitment): Markers {
  const g = nerve.gains
  const sat = (x: number) => (1 - Math.exp(-3 * x)) / (1 - Math.exp(-3)) // diminishing returns as more fibers join
  return {
    emgUv: FULL.emgUv * g.emg * sat(rec.down['laryngeal-motor']),
    hrPct: -FULL.hrDropPct * g.hr * sat(rec.down.cardiac),
    breathPct: FULL.breathPct * g.breath * sat(rec.up['sensory-C']),
  }
}
