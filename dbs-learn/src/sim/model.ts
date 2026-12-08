/**
 * Teaching model of bilateral subthalamic (STN) local field potentials recorded
 * from two four-contact DBS leads. Every sample frame holds the acquired contact
 * voltages (referenced to the implant case), a matching artifact-free neural copy,
 * and witness lanes for the heart, stimulation and the true burst state.
 *
 * This is a simplified educational model. It is not a device model and must not
 * be used to choose stimulation settings for a person.
 */
import { OnlineDetector, type DetectorSettings } from '../dsp/seizure'

export const FS = 250
export const SIDES = ['L', 'R'] as const
export type Side = (typeof SIDES)[number]
export const CONTACTS = 4
export const NCH = 8
/** Ring contacts are 1.5 mm long with 0.5 mm gaps: 2 mm between contact centres. */
export const PITCH_MM = 2
/** Each differential sensing channel in this teaching front end saturates at ±RANGE_UV. */
export const RANGE_UV = 400
export const TAU = Math.PI * 2

export const ch = (side: Side, contact: number) => (side === 'L' ? 0 : 4) + contact
/** Height of a contact centre above contact 0, the deepest contact. */
export const contactZ = (contact: number) => contact * PITCH_MM

/**
 * Witness lanes: the heart, delivered stimulation (mA), true burst state, the true beta envelope,
 * and the adaptive controller's own beta estimate (µV).
 */
export const LANE = { neural: 8, ecg: 16, stimL: 17, stimR: 18, burstL: 19, burstR: 20, betaL: 21, betaR: 22, senseL: 23, senseR: 24, accel: 25, segments: 26, seizureL: 38, seizureR: 39, detect: 40 } as const
/** Lanes 38–40 (epilepsy): true seizure intensity per side, and the online detector's state. */
export const STRIDE = 41
/** Directional leads split contact levels 1 and 2 into segments a, b and c, 120° apart (a faces anterior). */
export const SEGMENTS = ['a', 'b', 'c'] as const
export const SEGMENT_ANGLE = [0, 120, 240]
export const segLane = (side: Side, level: 1 | 2, segment: number) => LANE.segments + (side === 'L' ? 0 : 6) + (level - 1) * 3 + segment
/** The contact, and segment for a directional lane, that a recorded lane belongs to. */
export function laneContact(lane: number): { contact: number; segment?: number } {
  if (lane < LANE.segments) return { contact: lane % 4 }
  const k = (lane - LANE.segments) % 6
  return { contact: 1 + Math.floor(k / 3), segment: k % 3 }
}

export type Movement = 'rest' | 'left' | 'right'
/** Parkinson's disease (STN), dystonia (GPi), essential tremor (VIM thalamus) or focal epilepsy (anterior thalamus). */
export type Disorder = 'pd' | 'dystonia' | 'tremor' | 'epilepsy'
export const TARGET_OF = { pd: 'stn', dystonia: 'gpi', tremor: 'vim', epilepsy: 'ant' } as const
export const DISORDERS: { id: Disorder; label: string; target: string }[] = [
  { id: 'pd', label: 'Parkinson’s disease', target: 'STN' },
  { id: 'dystonia', label: 'Dystonia', target: 'GPi' },
  { id: 'tremor', label: 'Essential tremor', target: 'VIM' },
  { id: 'epilepsy', label: 'Focal epilepsy', target: 'ANT' },
]
/** The rhythm each condition's simulated recording is built around: a short tag for labels, and a name for prose. */
export const RHYTHM: Record<Disorder, { tag: string; name: string }> = {
  pd: { tag: 'β', name: 'beta' },
  dystonia: { tag: 'θ/α', name: 'θ/α rhythm' },
  tremor: { tag: 'tremor-band', name: 'tremor rhythm' },
  epilepsy: { tag: 'seizure', name: 'seizure activity' },
}
export interface StimSettings {
  on: boolean
  contact: Record<Side, number>
  amplitude: number
  frequency: number
  /** Pulse width (µs). */
  pulseWidth: number
}
/** Single-threshold adaptive DBS: amplitude ramps up while sensed beta exceeds the threshold. */
export interface AdaptiveSettings {
  on: boolean
  /** Centre of the ±3 Hz sensing band (Hz). */
  centre: number
  /** Beta amplitude threshold (µV). */
  threshold: number
  /** Ramp speed (mA per second). */
  ramp: number
  /** Time constant of the smoothed beta estimate (s). */
  smoothing: number
  min: number
  max: number
}
/** Responsive stimulation: each detection triggers a short burst on the detecting lead. */
export interface ResponsiveSettings {
  on: boolean
  /** Burst amplitude (mA). */
  amplitude: number
  /** Burst length (s). */
  burst: number
}
export interface Config {
  medication: 'off' | 'on'
  movement: Movement
  stim: StimSettings
  adaptive: AdaptiveSettings
  ecg: boolean
  /** Peak-dose dyskinesia; only expressed while levodopa is ON. */
  dyskinesia: boolean
  disorder: Disorder
  lead: 'ring' | 'directional'
  detector: DetectorSettings
  responsive: ResponsiveSettings
}
export type ConfigPatch = Partial<Omit<Config, 'stim' | 'adaptive' | 'detector' | 'responsive'>> & {
  stim?: Partial<Omit<StimSettings, 'contact'>> & { contact?: Partial<Record<Side, number>> }
  adaptive?: Partial<AdaptiveSettings>
  detector?: Partial<DetectorSettings>
  responsive?: Partial<ResponsiveSettings>
}
export const INITIAL: Config = {
  medication: 'off',
  movement: 'rest',
  stim: { on: false, contact: { L: 1, R: 1 }, amplitude: 2, frequency: 130, pulseWidth: 60 },
  adaptive: { on: false, centre: 20, threshold: 1.0, ramp: 6, smoothing: 0.25, min: 0, max: 3 },
  ecg: true,
  dyskinesia: false,
  disorder: 'pd',
  lead: 'ring',
  detector: { feature: 'linelength', threshold: 300, window: 1, persistence: 0.5, side: 'L', a: 0, b: 2 },
  responsive: { on: false, amplitude: 2, burst: 0.2 },
}
export function applyPatch(config: Config, patch: ConfigPatch): Config {
  return {
    ...config,
    ...patch,
    stim: {
      ...config.stim,
      ...patch.stim,
      contact: { ...config.stim.contact, ...patch.stim?.contact },
    },
    adaptive: { ...config.adaptive, ...patch.adaptive },
    detector: { ...config.detector, ...patch.detector },
    responsive: { ...config.responsive, ...patch.responsive },
  }
}

export interface Mark {
  sample: number
  label: string
  kind: 'action' | 'cue' | 'move'
}
export interface StateChange {
  sample: number
  config: Config
}

/** Hidden anatomy and physiology of one virtual person. */
export interface Subject {
  seed: number
  betaHz: Record<Side, number>
  /** Height (mm above contact 0) of the dorsal edge of the beta-generating motor region. */
  border: Record<Side, number>
  gain: Record<Side, number>
  /** Frequency of dyskinesia-related narrowband gamma (Hz). */
  gammaHz: Record<Side, number>
  /** Pallidal low-frequency (theta/alpha) peak in dystonia (Hz). */
  thetaHz: Record<Side, number>
  /** Essential tremor frequency (Hz). */
  tremorHz: number
  /** Direction (degrees from anterior, towards lateral) in which the beta generator lies from the lead. */
  betaAngle: Record<Side, number>
  /** Epilepsy: the side seizures start on. */
  focus: Side
  /** Epilepsy: frequency of the rhythmic phase as it begins (Hz); it slows towards 3 Hz. */
  ictalHz: number
  /** Epilepsy: how strongly this person responds to stimulation, 0 (not at all) to 1. */
  responder: number
}

export function randomGenerator(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let v = Math.imul(s ^ (s >>> 15), 1 | s)
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296
  }
}

export function makeSubject(seed: number): Subject {
  const r = randomGenerator(seed ^ 0x5eed5)
  const side = () => ({ hz: Math.round((16 + 10 * r()) * 10) / 10, border: 1.3 + 3.4 * r(), gain: 0.8 + 0.4 * r() })
  const L = side(),
    R = side()
  // Properties added later draw from their own stream so existing patients keep their values.
  const extra = randomGenerator(seed ^ 0x6a33a)
  return {
    seed,
    betaHz: { L: L.hz, R: R.hz },
    border: { L: L.border, R: R.border },
    gain: { L: L.gain, R: R.gain },
    gammaHz: { L: Math.round((66 + 16 * extra()) * 10) / 10, R: Math.round((66 + 16 * extra()) * 10) / 10 },
    thetaHz: { L: Math.round((5 + 4 * extra()) * 10) / 10, R: Math.round((5 + 4 * extra()) * 10) / 10 },
    tremorHz: Math.round((4.5 + 2.5 * extra()) * 10) / 10,
    betaAngle: { L: Math.round(360 * extra()), R: Math.round(360 * extra()) },
    ...epilepsyTraits(seed),
  }
}
function epilepsyTraits(seed: number) {
  const r = randomGenerator(seed ^ 0xe9e1)
  return {
    focus: (r() < 0.5 ? 'L' : 'R') as Side,
    ictalHz: Math.round((6 + 2 * r()) * 10) / 10,
    // A few people barely respond, as in the trials; most respond partly.
    responder: Math.round((r() < 0.2 ? 0.1 * r() : 0.35 + 0.65 * r()) * 100) / 100,
  }
}

/** Fraction of the local beta generator seen by a contact at height z. */
export const betaWeight = (z: number, border: number) => 1 / (1 + Math.exp((z - border) / 0.6))

const lerp = (a: number, b: number, f: number) => a + (b - a) * f
const bump = (x: number, m: number, s: number) => Math.exp(-0.5 * ((x - m) / s) ** 2)

export class Generator {
  sample = 0
  config: Config
  readonly subject: Subject
  marks: Mark[] = []
  states: StateChange[] = []
  private noise: () => number
  private bursts: () => number
  private heart: () => number
  private spare: number | null = null
  private local = new Float64Array(NCH * 2)
  private shared = new Float64Array(2)
  private phase = [0, 1.7]
  private remaining = [0, 0]
  private length = [1, 1]
  private amp = [0, 0]
  private med: number
  private dysk = 0
  private posture = [0, 0]
  private gammaPhase = [0.3, 2.1]
  /** Segments have their own noise stream so ring channels keep their exact samples. */
  private segRandom: () => number
  private segNoise = new Float64Array(12)
  private moveF = [1, 1]
  private rebound = [0, 0]
  private stimF = [0, 0]
  private ramp = [0, 0]
  private beat = 0.3
  private rate = 1.15
  /** Adaptive controller state per side: delivered amplitude, band-pass memory, smoothed estimate. */
  private adaptAmp = [0, 0]
  private bp = new Float64Array(8)
  private estimate = [0, 0]
  /** Epilepsy has its own random stream, so the other conditions keep their exact samples. */
  private epi: () => number
  /** Seizure schedule (samples): time to the next onset, time since onset (-1 between seizures), artefacts and spikes. */
  private sz = { next: 0, t: -1, dur: 0, spread: 0, post: 0, chew: 0, chewLen: 0, chewNext: 0, spike: -1, spikeNext: 0 }
  private szPhase = [0, 0]
  private detector: OnlineDetector
  private acq = new Float64Array(NCH)
  /** Responsive stimulation: samples left in the current burst, blanking after it, therapies in this episode. */
  private burst = 0
  private blank = 0
  private therapies = 0
  private sinceTherapy = 0

  constructor(seed = 7, config: ConfigPatch = {}) {
    this.config = applyPatch(INITIAL, config)
    this.subject = makeSubject(seed)
    this.noise = randomGenerator(seed)
    this.bursts = randomGenerator(seed ^ 0xb0b)
    this.heart = randomGenerator(seed ^ 0xec9)
    this.segRandom = randomGenerator(seed ^ 0x5e9)
    this.med = this.config.medication === 'on' ? 1 : 0
    this.epi = randomGenerator(seed ^ 0x5e12e)
    this.detector = new OnlineDetector(this.config.detector, FS)
    this.resetSeizures()
    this.states.push({ sample: 0, config: this.config })
  }

  /** The first seizure comes within 10–20 s, so a learner meets one soon after switching to epilepsy. */
  private resetSeizures() {
    const r = this.epi
    Object.assign(this.sz, { next: Math.round((10 + 10 * r()) * FS), t: -1, post: 0, chew: 0, chewNext: Math.round((6 + 10 * r()) * FS), spike: -1, spikeNext: Math.round((3 + 4 * r()) * FS) })
  }

  /** Seizures last 14–24 s with 30–65 s between them: compressed from hours so a lesson sees several. */
  private seizureClock() {
    const z = this.sz,
      r = this.epi
    if (z.t < 0) {
      if (z.post > 0) z.post--
      if (--z.next <= 0) {
        z.t = 0
        z.dur = Math.round((14 + 10 * r()) * FS)
        z.spread = Math.round((2 + 2 * r()) * FS)
      }
    } else if (++z.t >= z.dur) {
      z.t = -1
      z.post = 6 * FS
      z.next = Math.round((30 + 35 * r()) * FS)
    }
    // Chewing: jaw movement and muscle bursts, 1.5–3 s long every 18–48 s.
    if (z.chew > 0) z.chew--
    else if (--z.chewNext <= 0) {
      z.chew = z.chewLen = Math.round((1.5 + 1.5 * r()) * FS)
      z.chewNext = Math.round((18 + 30 * r()) * FS)
    }
    // Interictal spikes between seizures, every 5–13 s.
    if (z.spike >= 0) {
      if (++z.spike > 0.15 * FS) z.spike = -1
    } else if (z.t < 0 && --z.spikeNext <= 0) {
      z.spike = 0
      z.spikeNext = Math.round((5 + 8 * r()) * FS)
    }
  }

  configure(patch: ConfigPatch, label?: string) {
    const old = this.config
    this.config = applyPatch(old, patch)
    if (old.movement !== 'rest' && this.config.movement === 'rest') {
      // Post-movement beta rebound, strongest contralateral to the moving hand.
      const contra = old.movement === 'right' ? 0 : 1
      this.rebound[contra] = Math.round(1.2 * FS)
      this.rebound[1 - contra] = Math.round(0.7 * FS)
    }
    this.states.push({ sample: this.sample, config: this.config })
    if (label) this.marks.push({ sample: this.sample, label, kind: 'action' })
    const d = old.detector,
      e = this.config.detector
    if (d.feature !== e.feature || d.threshold !== e.threshold || d.window !== e.window || d.persistence !== e.persistence || d.side !== e.side || d.a !== e.a || d.b !== e.b)
      this.detector = new OnlineDetector(e, FS)
    if (old.disorder !== 'epilepsy' && this.config.disorder === 'epilepsy') this.resetSeizures()
  }

  mark(label: string, kind: Mark['kind'] = 'cue') {
    this.marks.push({ sample: this.sample, label, kind })
  }

  private gauss() {
    if (this.spare !== null) {
      const v = this.spare
      this.spare = null
      return v
    }
    const u = Math.max(1e-12, this.noise()),
      v = this.noise()
    const r = Math.sqrt(-2 * Math.log(u))
    this.spare = r * Math.sin(TAU * v)
    return r * Math.cos(TAU * v)
  }

  block(count: number): Float32Array {
    const out = new Float32Array(count * STRIDE)
    const cfg = this.config,
      sub = this.subject
    for (let n = 0; n < count; n++, this.sample++) {
      const t = this.sample / FS,
        o = n * STRIDE
      // Levodopa effect compressed into seconds for teaching (time constant 4 s).
      this.med += ((cfg.medication === 'on' ? 1 : 0) - this.med) / (4 * FS)
      this.dysk += ((cfg.dyskinesia ? this.med : 0) - this.dysk) / (2 * FS)
      this.beat += this.rate / FS
      if (this.beat >= 1) {
        this.beat -= 1
        this.rate = 1.1 + 0.24 * (this.heart() - 0.5)
      }
      const b = this.beat
      const ecg =
        1000 *
        (bump(b, 0.2, 0.011) - 0.22 * bump(b, 0.232, 0.011) - 0.08 * bump(b, 0.17, 0.01) + 0.28 * bump(b, 0.5, 0.05))
      out[o + LANE.ecg] = ecg
      const epi = cfg.disorder === 'epilepsy'
      // Chewing reaches every contact almost equally; unequal contact gains let a little through each pair.
      let chew = 0
      if (epi) {
        this.seizureClock()
        const z = this.sz
        if (z.chew > 0) {
          const u = (z.chewLen - z.chew) / FS
          chew = 40 * Math.sin(TAU * 1.4 * u) + ((u * 1.4) % 1 < 0.35 ? CHEW_EMG * (this.epi() - 0.5) * 3.46 : 0)
        }
      }
      for (let si = 0; si < 2; si++) {
        const side = SIDES[si],
          border = sub.border[side]
        const contra = (cfg.movement === 'right' && side === 'L') || (cfg.movement === 'left' && side === 'R')
        let target = cfg.movement === 'rest' ? 1 : contra ? 0.25 : 0.85
        if (cfg.movement === 'rest' && this.rebound[si] > 0) {
          target = 1.45
          this.rebound[si]--
        }
        this.moveF[si] += (target - this.moveF[si]) / (0.12 * FS)
        const k = cfg.stim.contact[side]
        const adaptive = cfg.adaptive.on && cfg.stim.on
        // Responsive bursts on the detecting lead start and stop at once, without the soft start.
        const responsive = cfg.responsive.on && side === cfg.detector.side
        const amp = responsive ? (this.burst > 0 ? cfg.responsive.amplitude : 0) : adaptive ? this.adaptAmp[si] : cfg.stim.amplitude
        const want = cfg.stim.on && (adaptive || amp > 0) ? 1 : 0
        // Soft start: amplitude ramps over half a second.
        if (responsive) this.ramp[si] = this.burst > 0 ? 1 : 0
        else this.ramp[si] = Math.max(0, Math.min(1, this.ramp[si] + (want ? 1 : -1) / (0.5 * FS)))
        const reach = Math.exp(-((contactZ(k) - (border - 1)) ** 2) / (2 * 2.2 ** 2))
        // Charge per pulse matters: express the amplitude as its 60 µs equivalent (strength–duration, chronaxie 40 µs).
        const pw = cfg.stim.pulseWidth || 60
        const equivalent = (amp * (1 + 40 / 60)) / (1 + 40 / pw)
        const effect = this.ramp[si] * (equivalent / (equivalent + 1.5)) * reach
        // Suppression builds within a few hundred milliseconds and outlasts the stimulation by about a second.
        this.stimF[si] += (effect - this.stimF[si]) / ((effect > this.stimF[si] ? 0.25 : 1.2) * FS)
        const sf = this.stimF[si]
        const pd = cfg.disorder === 'pd',
          tremor = cfg.disorder === 'tremor'
        // Levodopa acts on the parkinsonian STN rhythm only.
        const med = pd ? this.med : 0
        const rate = lerp(1.0, 1.3, med) * (1 - 0.45 * sf)
        const meanDuration = lerp(0.45, 0.2, med) * (1 - 0.5 * sf)
        // Essential tremor: a tremor-frequency rhythm with posture or action, mostly opposite the active hand.
        this.posture[si] += ((cfg.movement === 'rest' ? 0.05 : contra ? 1 : 0.3) - this.posture[si]) / (0.4 * FS)
        if (this.remaining[si] <= 0 && this.bursts() < rate / FS) {
          const u = Math.max(1e-9, this.bursts()),
            g = Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * this.bursts())
          this.length[si] = Math.round(Math.max(0.1, meanDuration * Math.exp(0.45 * g)) * FS)
          this.remaining[si] = this.length[si]
          this.amp[si] = 0.75 + 0.5 * this.bursts()
        }
        let envelope = lerp(0.2, 0.1, med),
          inBurst = 0
        if (this.remaining[si] > 0) {
          const u = 1 - this.remaining[si] / this.length[si]
          envelope += this.amp[si] * Math.sin(Math.PI * u) ** 2
          this.remaining[si]--
          inBurst = 1
        }
        if (tremor) envelope = 0.15 + this.posture[si]
        const level = sub.gain[side] * (pd ? this.moveF[si] : 1) * (1 - 0.8 * sf) * lerp(1, 0.95, med)
        const centre = pd ? sub.betaHz[side] : tremor ? sub.tremorHz : sub.thetaHz[side]
        this.phase[si] += (TAU * (centre + (pd ? 0.8 : 0.25) * Math.sin(0.27 * t + 1.3 * si))) / FS
        const beta = 3.6 * level * envelope * Math.sin(this.phase[si])
        // Narrowband gamma with dyskinesia; under stimulation it entrains to half the stimulation frequency.
        const half = cfg.stim.frequency / 2
        const entrained = this.ramp[si] > 0.5 && half >= 55 && half <= 95
        this.gammaPhase[si] += (TAU * (entrained ? half : sub.gammaHz[side] + 0.6 * Math.sin(0.19 * t + si))) / FS
        const gamma = 1.6 * this.dysk * Math.sin(this.gammaPhase[si])
        // Epilepsy: the seizure rhythm, interictal spikes and the background it suppresses (bg).
        let sv = 0,
          intensity = 0,
          bg = 1
        if (epi) {
          const z = this.sz,
            atFocus = SIDES.indexOf(sub.focus) === si
          if (z.t >= 0) {
            const tau = z.t - (atFocus ? 0 : z.spread),
              dur = z.dur - (atFocus ? 0 : z.spread),
              lvfa = 3 * FS
            if (tau >= 0) {
              let hz: number, a: number
              if (tau < lvfa) {
                // Onset: low-voltage fast activity, slowing from 22 to 16 Hz, with the background flattened.
                hz = 22 - (6 * tau) / lvfa
                a = 0.25 + (0.45 * tau) / lvfa
                bg = 0.5
              } else {
                // Then rhythmic spike-and-wave that slows towards 3 Hz and grows until an abrupt end.
                const p = (tau - lvfa) / Math.max(1, dur - lvfa)
                hz = sub.ictalHz - (sub.ictalHz - 3) * p
                a = 1.2 + 1.8 * p
              }
              this.szPhase[si] += (TAU * hz) / FS
              const ph = this.szPhase[si]
              const wave = tau < lvfa ? Math.sin(ph) : (Math.sin(ph) + 0.6 * Math.sin(2 * ph + 0.5) + 0.35 * Math.sin(3 * ph + 1)) / 1.4
              intensity = a * (atFocus ? 1 : 0.35) * sub.gain[side]
              sv = ICTAL_UV * intensity * wave
            }
          } else if (z.post > 0) bg = 0.3 + 0.7 * (1 - z.post / (6 * FS))
          if (z.spike >= 0) {
            const u = z.spike / FS
            sv += (atFocus ? 1 : 0.3) * SPIKE_UV * (Math.exp(-(((u - 0.02) / 0.008) ** 2)) - 0.35 * Math.exp(-(((u - 0.08) / 0.03) ** 2)))
          }
        }
        const far = (this.shared[si] = 0.995 * this.shared[si] + 0.42 * this.gauss())
        const stimAmp = 250 * amp * this.ramp[si]
        const f = cfg.stim.frequency
        // The artifact after the analog anti-alias stage: the fundamental plus a weak harmonic.
        const wave = stimAmp ? Math.sin(TAU * f * t + 0.4) + 0.12 * Math.sin(2 * TAU * f * t + 1.1) : 0
        const acquired = [0, 0, 0, 0]
        for (let c = 0; c < CONTACTS; c++) {
          const i = si * 4 + c
          const slow = (this.local[2 * i] = 0.97 * this.local[2 * i] + 0.2 * this.gauss())
          const fast = (this.local[2 * i + 1] = 0.5 * this.local[2 * i + 1] + 0.45 * this.gauss())
          const neural = epi ? betaWeight(contactZ(c), border) * (beta * bg + gamma + sv) + far + (slow + fast) * bg : betaWeight(contactZ(c), border) * (beta + gamma) + far + slow + fast
          const chewed = epi ? chew * (1 + CHEW_GAIN * c) * (si ? 0.9 : 1) : 0
          // The implant case is the reference and sits in the chest, so the heart is a shared input.
          const cardiac = cfg.ecg ? ecg * 0.025 * (1 + 0.018 * c) * (si ? 0.8 : 1) : 0
          let artifact = 0
          if (stimAmp) {
            const d = Math.abs(contactZ(c) - contactZ(k))
            // Slight tissue asymmetry keeps the flanking-pair residual small but non-zero.
            artifact = ((stimAmp * (c > k ? 1.03 : 1)) / (1 + d / 0.75)) * wave
          }
          out[o + i] = acquired[c] = epi ? neural + cardiac + artifact + chewed : neural + cardiac + artifact
          out[o + LANE.neural + i] = neural
          if (c === 1 || c === 2) {
            // Each segment sees the generator more strongly the more it faces it; the three average to the ring.
            let sum = 0
            for (let g = 0; g < 3; g++) {
              const n = si * 6 + (c - 1) * 3 + g
              this.segNoise[n] = 0.6 * this.segNoise[n] + 0.5 * (this.segRandom() - 0.5)
              const facing = 1 + 0.75 * Math.cos(((SEGMENT_ANGLE[g] - sub.betaAngle[side]) * Math.PI) / 180)
              const v = epi
                ? betaWeight(contactZ(c), border) * (beta * bg * facing + gamma + sv) + far + (slow + fast) * bg + this.segNoise[n] + cardiac + artifact + chewed
                : betaWeight(contactZ(c), border) * (beta * facing + gamma) + far + slow + fast + this.segNoise[n] + cardiac + artifact
              out[o + segLane(side, c as 1 | 2, g)] = v
              sum += v
            }
            // A directional lead's ring reading is the mean of its segments.
            if (cfg.lead === 'directional') out[o + i] = acquired[c] = sum / 3
          }
        }
        // The controller senses the pair flanking the stimulating contact; without one it must use a pair that contains it.
        const [a, b] = k >= 1 && k <= 2 ? [k - 1, k + 1] : k === 0 ? [0, 1] : [2, 3]
        const sensed = Math.max(-RANGE_UV, Math.min(RANGE_UV, acquired[a] - acquired[b]))
        const ad = cfg.adaptive
        const w = (TAU * ad.centre) / FS,
          alpha = Math.sin(w) / (2 * (ad.centre / 6)),
          a0 = 1 + alpha
        const m = si * 4,
          y = (alpha / a0) * sensed - (alpha / a0) * this.bp[m + 1] + ((2 * Math.cos(w)) / a0) * this.bp[m + 2] - ((1 - alpha) / a0) * this.bp[m + 3]
        this.bp[m + 1] = this.bp[m]
        this.bp[m] = sensed
        this.bp[m + 3] = this.bp[m + 2]
        this.bp[m + 2] = y
        this.estimate[si] += ((Math.abs(y) * Math.PI) / 2 - this.estimate[si]) / Math.max(1, ad.smoothing * FS)
        if (adaptive) {
          const step = ad.ramp / FS
          this.adaptAmp[si] = Math.max(ad.min, Math.min(ad.max, this.adaptAmp[si] + (this.estimate[si] > ad.threshold ? step : -step)))
        } else this.adaptAmp[si] = cfg.adaptive.min
        out[o + (si ? LANE.senseR : LANE.senseL)] = this.estimate[si]
        out[o + (si ? LANE.burstR : LANE.burstL)] = inBurst
        out[o + (si ? LANE.stimR : LANE.stimL)] = this.ramp[si] * amp
        out[o + (si ? LANE.betaR : LANE.betaL)] = epi ? level * envelope * bg + 1.5 * intensity : level * envelope
        out[o + (si ? LANE.seizureR : LANE.seizureL)] = intensity
        for (let c = 0; c < CONTACTS; c++) this.acq[si * 4 + c] = acquired[c]
        // The accelerometer sits on the active hand, whose tremor is driven by the opposite thalamus.
        if (tremor && contra)
          out[o + LANE.accel] = 80 * this.posture[si] * (1 - 0.85 * sf) * (0.85 + 0.15 * Math.sin(0.9 * t) + 0.08 * Math.sin(2.3 * t)) * Math.sin(this.phase[si] - 0.6)
      }
      if (epi || cfg.responsive.on) this.respond(cfg, out, o)
    }
    return out
  }

  /**
   * The online detector watches its pair; with responsive stimulation on, each detection triggers a
   * burst on that lead, then the input is blanked for half a second. Up to five therapies per episode.
   */
  private respond(cfg: Config, out: Float32Array, o: number) {
    const d = cfg.detector,
      base = d.side === 'L' ? 0 : 4
    const x = Math.max(-RANGE_UV, Math.min(RANGE_UV, this.acq[base + d.a] - this.acq[base + d.b]))
    if (this.burst > 0 && --this.burst === 0) this.blank = Math.round(0.5 * FS)
    const blank = this.burst > 0 || this.blank > 0
    if (this.blank > 0) this.blank--
    if (++this.sinceTherapy > 10 * FS) this.therapies = 0
    if (this.detector.step(x, blank) && cfg.responsive.on && this.therapies < 5) {
      this.burst = Math.max(1, Math.round(cfg.responsive.burst * FS))
      this.therapies++
      this.sinceTherapy = 0
      this.detector.rearm()
      // Early in a seizure a burst sometimes ends it; how often depends on the person.
      const z = this.sz
      if (z.t >= 0 && z.t < 10 * FS && this.epi() < 0.3 * this.subject.responder) z.dur = Math.min(z.dur, z.t + Math.round(1.5 * FS))
    }
    out[o + LANE.detect] = this.burst > 0 ? 2 : this.detector.active ? 1 : 0
  }
}

/** Epilepsy amplitudes (µV at a contact fully inside the generator region). */
const ICTAL_UV = 9
const SPIKE_UV = 28
/** Chewing: muscle-burst amplitude (µV, common to all contacts) and the gain step between contacts. */
const CHEW_EMG = 16
const CHEW_GAIN = 0.07
