/**
 * A causal seizure detector of the kind responsive neurostimulators run: one bipolar channel,
 * one feature (line length or 3–9 Hz band amplitude) averaged over a short window, an absolute
 * threshold, a persistence requirement and hysteresis. The same code runs inside the simulator
 * (to trigger responsive stimulation) and in the panels (to replay a recording with new
 * settings), so what the learner tunes is exactly what fires. Teaching model, not a device.
 */
export type Feature = 'linelength' | 'band'
export interface DetectorSettings {
  feature: Feature
  /** µV/s for line length, µV for band amplitude. */
  threshold: number
  /** Feature averaging window (s). */
  window: number
  /** How long the feature must stay above threshold before a detection (s). */
  persistence: number
  side: 'L' | 'R'
  /** The bipolar pair: contact a minus contact b. */
  a: number
  b: number
}
export const FEATURE_UNIT: Record<Feature, string> = { linelength: 'µV/s', band: 'µV' }
/** The band-amplitude feature's pass band (Hz): the evolving ictal rhythm, below most chewing artefact. */
export const SEIZURE_BAND = [3, 9] as const

export const FEATURE_NAME: Record<Feature, string> = { linelength: 'Line length', band: '3–9 Hz amplitude' }
/** The feature must fall below this fraction of the threshold for `RELEASE_S` to end an episode. */
export const HYSTERESIS = 0.8
export const RELEASE_S = 1

/** Second-order section (RBJ cookbook), direct form I. */
class Biquad {
  private x1 = 0
  private x2 = 0
  private y1 = 0
  private y2 = 0
  constructor(private b0: number, private b1: number, private b2: number, private a1: number, private a2: number) {}
  static lowpass(f: number, fs: number, q = Math.SQRT1_2) {
    const w = (2 * Math.PI * f) / fs,
      alpha = Math.sin(w) / (2 * q),
      c = Math.cos(w),
      a0 = 1 + alpha
    return new Biquad((1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0, (-2 * c) / a0, (1 - alpha) / a0)
  }
  static highpass(f: number, fs: number, q = Math.SQRT1_2) {
    const w = (2 * Math.PI * f) / fs,
      alpha = Math.sin(w) / (2 * q),
      c = Math.cos(w),
      a0 = 1 + alpha
    return new Biquad((1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - alpha) / a0)
  }
  step(x: number) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2
    this.x2 = this.x1
    this.x1 = x
    this.y2 = this.y1
    this.y1 = y
    return y
  }
}

export class OnlineDetector {
  /** Current feature value. */
  feature = 0
  /** True from a detection until the feature has stayed below the release level. */
  active = false
  private ring: Float64Array
  private head = 0
  private filled = 0
  private sum = 0
  private prev: number | null = null
  private hp: Biquad
  private lp: Biquad
  private above = 0
  private below = 0
  readonly settings: DetectorSettings

  constructor(settings: DetectorSettings, private fs = 250) {
    this.settings = { ...settings }
    this.ring = new Float64Array(Math.max(1, Math.round(settings.window * fs)))
    this.hp = Biquad.highpass(SEIZURE_BAND[0], fs)
    this.lp = Biquad.lowpass(SEIZURE_BAND[1], fs)
  }

  /** Feed one sample; returns true on the sample where a detection fires. While `blank`, the input is ignored. */
  step(x: number, blank = false): boolean {
    if (blank) return false
    const s = this.settings
    let v: number
    if (s.feature === 'linelength') {
      v = this.prev === null ? 0 : Math.abs(x - this.prev) * this.fs
      this.prev = x
    } else v = (Math.abs(this.lp.step(this.hp.step(x))) * Math.PI) / 2
    this.sum += v - this.ring[this.head]
    this.ring[this.head] = v
    this.head = (this.head + 1) % this.ring.length
    this.filled = Math.min(this.ring.length, this.filled + 1)
    this.feature = this.sum / this.filled
    if (!this.active) {
      this.above = this.feature > s.threshold ? this.above + 1 : 0
      if (this.above >= Math.max(1, Math.round(s.persistence * this.fs))) {
        this.active = true
        this.below = 0
        return true
      }
    } else {
      this.below = this.feature < HYSTERESIS * s.threshold ? this.below + 1 : 0
      if (this.below >= RELEASE_S * this.fs) {
        this.active = false
        this.above = 0
      }
    }
    return false
  }

  /** Start a fresh episode, as after a therapy: persistence must be met again before the next detection. */
  rearm() {
    this.active = false
    this.above = 0
    this.below = 0
  }
}

/** Run the detector over a recording; `warm` leading samples prime it and are excluded from the result. */
export function detectSeries(x: ArrayLike<number>, settings: DetectorSettings, warm = 0, fs = 250) {
  const det = new OnlineDetector(settings, fs)
  const n = x.length - warm
  const feature = new Float64Array(Math.max(0, n))
  const detections: number[] = []
  for (let i = 0; i < x.length; i++) {
    const fired = det.step(x[i])
    if (i >= warm) {
      feature[i - warm] = det.feature
      if (fired) detections.push(i - warm)
    }
  }
  return { feature, detections }
}

/** [start, end) runs where the test holds. */
export function episodes(n: number, test: (i: number) => boolean): [number, number][] {
  const out: [number, number][] = []
  let start = -1
  for (let i = 0; i < n; i++) {
    const on = test(i)
    if (on && start < 0) start = i
    if (!on && start >= 0) {
      out.push([start, i])
      start = -1
    }
  }
  if (start >= 0) out.push([start, n])
  return out
}

export interface Evaluation {
  seizures: number
  caught: number
  missed: number
  falseAlarms: number
  /** Detection delay from electrographic onset (s), one per caught seizure. */
  latencies: number[]
}
/**
 * Score detections against true seizures. A detection from onset until `grace` seconds after
 * the seizure ends catches it (the first one sets the latency); any other is a false alarm, except
 * within `ignore`: seizures already under way when the recording window opened.
 */
export function evaluate(detections: number[], seizures: [number, number][], fs = 250, grace = 2, ignore: [number, number][] = []): Evaluation {
  const caughtAt = new Map<number, number>()
  let falseAlarms = 0
  for (const d of detections) {
    const k = seizures.findIndex(([a, b]) => d >= a && d < b + grace * fs)
    if (k < 0 && ignore.some(([a, b]) => d >= a && d < b + grace * fs)) continue
    if (k < 0) falseAlarms++
    else if (!caughtAt.has(k)) caughtAt.set(k, d)
  }
  const latencies = [...caughtAt.entries()].sort((p, q) => p[0] - q[0]).map(([k, d]) => (d - seizures[k][0]) / fs)
  return { seizures: seizures.length, caught: caughtAt.size, missed: seizures.length - caughtAt.size, falseAlarms, latencies }
}

export const median = (v: number[]) => {
  if (!v.length) return NaN
  const s = [...v].sort((a, b) => a - b),
    m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/**
 * Split true seizures into those scored in the window [start, end) and those ignored: already under
 * way when it opened, or starting in its last `tail` seconds, too recent for a detector to have fired.
 */
export function splitWindow(all: [number, number][], start: number, end = Infinity, fs = 250, tail = 10): { scored: [number, number][]; ignored: [number, number][] } {
  const shift = ([a, b]: [number, number]): [number, number] => [a - start, b - start]
  const inside = all.filter(([a, b]) => b > start && a < end)
  const scored = inside.filter(([a]) => a >= start && a < end - tail * fs)
  return { scored: scored.map(shift), ignored: inside.filter((s) => !scored.includes(s)).map(shift) }
}
