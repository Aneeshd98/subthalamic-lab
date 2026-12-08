/**
 * MR-guided focused ultrasound thalamotomy in one axial plane through the left VIM.
 * Coordinates are millimetres from the planned target: `ap` positive is anterior,
 * `ml` positive is lateral. The sensory relay nucleus (Vc) lies posterior and the
 * internal capsule lateral. Each patient has a hidden best spot for tremor and a
 * small offset between where the beam is aimed and where the heat lands, which
 * MR thermometry shows. Schematic geometry and effect sizes: a teaching model.
 */
import { randomGenerator } from './model'

export type Level = 'align' | 'test' | 'lesion'
export type When = 'during' | 'day1' | 'month3'

/** Peak focal temperature and the radius (mm) of the zone each level affects. */
export const LEVELS: Record<Level, { label: string; celsius: number; radius: number }> = {
  align: { label: 'Alignment', celsius: 42, radius: 0 },
  test: { label: 'Test', celsius: 48, radius: 1.6 },
  lesion: { label: 'Lesion', celsius: 57, radius: 2.2 },
}
/** Extra radius of swelling around a lesion, the day after and three months on. */
export const OEDEMA: Record<Exclude<When, 'during'>, number> = { day1: 1.0, month3: 0.2 }
/** Vc begins this far behind the planned target, the internal capsule this far lateral. */
export const VC_AP = -2.6
export const CAPSULE_ML = 3.4
/** Aim limits either side of the planned target. */
export const AIM_LIMIT = 3

export interface FusPatient {
  /** Hidden best spot for tremor control. */
  best: { ap: number; ml: number }
  /** Offset between the aim and where the heat actually lands. */
  shift: { ap: number; ml: number }
}

export function fusPatient(seed: number): FusPatient {
  const r = randomGenerator(seed ^ 0xf0c05)
  const u = (lo: number, hi: number) => lo + (hi - lo) * r()
  return {
    best: { ap: u(-1, 1.2), ml: u(-1, 1) },
    shift: { ap: u(-0.9, 0.9), ml: u(-0.9, 0.9) },
  }
}

export interface Spot {
  ap: number
  ml: number
}
/** Where the heat lands for a given aim. */
export const landing = (p: FusPatient, aim: Spot): Spot => ({ ap: aim.ap + p.shift.ap, ml: aim.ml + p.shift.ml })

export interface Effect {
  /** Residual tremor as a fraction of the baseline (1 = unchanged). */
  tremor: number
  /** Tingling or numbness from heat reaching Vc, 0–1. */
  paresthesia: number
  /** Weakness or slurred speech from heat reaching the internal capsule, 0–1. */
  weakness: number
  /** Unsteadiness, mostly from swelling, 0–1. */
  unsteady: number
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => {
  const t = clamp01(v)
  return t * t * (3 - 2 * t)
}

/** Radius of the affected zone for a sonication at `level`, seen at `when`. */
export function zoneRadius(level: Level, when: When) {
  const r = LEVELS[level].radius
  if (level !== 'lesion' || when === 'during') return r
  return r + OEDEMA[when]
}

/**
 * Effect of one sonication at `level` landing at `at`. A test sonication is reversible
 * and only partly suppresses tremor while the heat lasts; a lesion is permanent, and its
 * swelling adds to the side effects the day after.
 */
export function effect(p: FusPatient, at: Spot, level: Level, when: When = 'during'): Effect {
  if (level === 'align') return { tremor: 1, paresthesia: 0, weakness: 0, unsteady: 0 }
  const r = zoneRadius(level, when),
    core = LEVELS[level].radius
  const d = Math.hypot(at.ap - p.best.ap, at.ml - p.best.ml)
  // Tremor control needs the permanent core (or the test zone) over the best spot.
  const cover = smooth((core + 0.4 - d) / 1.6)
  const tremor = 1 - (level === 'test' ? 0.65 : 0.92) * cover
  // Side effects grow with how far the zone, swelling included, reaches past each boundary.
  const intoVc = r - (at.ap - VC_AP)
  const intoCapsule = r - (CAPSULE_ML - at.ml)
  const temporary = level === 'test' ? 0.8 : 1
  return {
    tremor,
    paresthesia: temporary * smooth(intoVc / 1.6),
    weakness: temporary * smooth(intoCapsule / 1.6),
    unsteady: level === 'lesion' ? smooth((r - 2.6) / 2) : 0,
  }
}

export const severity = (v: number) => (v < 0.1 ? 'none' : v < 0.4 ? 'mild' : v < 0.7 ? 'moderate' : 'marked')
