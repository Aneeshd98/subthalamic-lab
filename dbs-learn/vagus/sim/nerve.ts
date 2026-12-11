/**
 * A virtual cervical vagus nerve: fascicles and a representative sample of fibers.
 *
 * Morphometry follows human mid-cervical vagus micro-CT (Upadhye et al. 2022: 6.6 ± 2.8 fascicles,
 * fascicle diameter 514 ± 142 µm). Organisation follows swine micro-CT tracking (Jayaprakash et al.
 * 2023): myelinated efferents gather in their own fascicles (laryngeal, cardiac), while small
 * unmyelinated afferents are spread through most fascicles. Each sampled fiber stands for many real
 * ones; `share` says how many, so totals keep the vagus's make-up (mostly C fibers).
 */
import type { FiberKind } from './fibers'

export type FiberType = 'A' | 'B' | 'C'
/** What the fiber does, and so which way its signal matters. */
export type Role = 'laryngeal-motor' | 'sensory-A' | 'cardiac' | 'sensory-C'

export interface Fascicle {
  x: number
  y: number
  radius: number
  kind: 'laryngeal' | 'cardiac' | 'mixed'
}

export interface Fiber {
  type: FiberType
  role: Role
  kind: FiberKind
  diameter: number
  x: number
  y: number
  fascicle: number
  /** Real fibers this one stands for, relative within the nerve. */
  share: number
  /** Fiber-to-fiber variation in excitability (multiplies every threshold). */
  jitter: number
}

export interface Nerve {
  seed: number
  /** Nerve radius and cuff inner radius, cm. */
  radius: number
  cuffRadius: number
  fascicles: Fascicle[]
  fibers: Fiber[]
  /** Subject-level gains for the organ responses. */
  gains: { emg: number; hr: number; breath: number }
}

export function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r())

export const SAMPLE = { 'laryngeal-motor': 14, 'sensory-A': 14, cardiac: 18, 'sensory-C': 28 } as const
/** Approximate make-up of the cervical vagus by fiber count. */
const COUNT = { 'laryngeal-motor': 0.04, 'sensory-A': 0.08, cardiac: 0.08, 'sensory-C': 0.8 } as const

export function makeNerve(seed: number): Nerve {
  const r = rng(seed * 7919 + 13)
  const radius = 0.11 + 0.03 * r() // 2.2–2.8 mm diameter
  const cuffRadius = radius + 0.015 + 0.015 * r()
  const nf = Math.max(4, Math.min(10, Math.round(6.6 + 1.6 * gauss(r))))
  const fascicles: Fascicle[] = []
  for (let tries = 0; fascicles.length < nf && tries < 4000; tries++) {
    const fr = Math.max(0.015, Math.min(0.04, (0.0514 + 0.0142 * gauss(r)) / 2))
    const a = 2 * Math.PI * r()
    const d = Math.sqrt(r()) * (radius - fr - 0.008)
    const x = d * Math.cos(a)
    const y = d * Math.sin(a)
    if (fascicles.every((f) => Math.hypot(f.x - x, f.y - y) > f.radius + fr + 0.004)) fascicles.push({ x, y, radius: fr, kind: 'mixed' })
  }
  // One laryngeal and one cardiac fascicle; the rest are mixed sensory.
  const order = fascicles.map((_, i) => i).sort(() => r() - 0.5)
  fascicles[order[0]].kind = 'laryngeal'
  fascicles[order[1]].kind = 'cardiac'

  const fibers: Fiber[] = []
  const place = (fi: number) => {
    const f = fascicles[fi]
    const a = 2 * Math.PI * r()
    const d = Math.sqrt(r()) * f.radius * 0.9
    return { x: f.x + d * Math.cos(a), y: f.y + d * Math.sin(a) }
  }
  const pick = (kinds: Fascicle['kind'][]) => {
    const ids = fascicles.map((f, i) => (kinds.includes(f.kind) ? i : -1)).filter((i) => i >= 0)
    return ids[Math.floor(r() * ids.length)]
  }
  const add = (role: Role, type: FiberType, kind: FiberKind, diameter: () => number, where: Fascicle['kind'][]) => {
    for (let i = 0; i < SAMPLE[role]; i++) {
      const fi = pick(where)
      fibers.push({ type, role, kind, diameter: diameter(), ...place(fi), fascicle: fi, share: COUNT[role] / SAMPLE[role], jitter: Math.exp(0.06 * gauss(r)) })
    }
  }
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  add('laryngeal-motor', 'A', 'myelinated', () => clamp(9 + 1.5 * gauss(r), 6, 12), ['laryngeal'])
  add('sensory-A', 'A', 'myelinated', () => clamp(6 + 1.8 * gauss(r), 3.5, 10), ['mixed', 'laryngeal'])
  add('cardiac', 'B', 'myelinated', () => clamp(2.4 + 0.5 * gauss(r), 1.5, 3.5), ['cardiac'])
  add('sensory-C', 'C', 'unmyelinated', () => clamp(0.9 + 0.25 * gauss(r), 0.5, 1.4), ['mixed', 'cardiac', 'laryngeal'])

  const g = () => Math.exp(0.15 * gauss(r))
  return { seed, radius, cuffRadius, fascicles, fibers, gains: { emg: g(), hr: g(), breath: g() } }
}
