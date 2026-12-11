/**
 * Population responses. With ring contacts the field is the same all the way round the nerve, so a
 * fiber's response depends only on its diameter and its distance from the nerve's centre. The
 * engine simulates a grid of (diameter, radius) points once per electrode setting and waveform, and
 * every fiber reads its response from the grid.
 *
 * A response is not one threshold. For each direction it is the set of amplitudes at which a spike
 * gets out that way: from excitation upward, until block (at an anode, or by strong
 * hyperpolarisation around the cathode) stops it, and sometimes past that again.
 */
import { contacts, type Config } from './electrode'
import { profile } from './field'
import { discretise, simulate, type FiberKind } from './fibers'
import type { Fiber, Nerve } from './nerve'
import type { Waveform } from './waveform'

/** Amplitudes in µA, [from, to). `to` is Infinity when the interval runs past the stimulator's range. */
export type Interval = [number, number]
export interface Response {
  up: Interval[]
  down: Interval[]
}

export const MIN_UA = 40
export const MAX_UA = 30000
const STEP = 1.35
const REFINE = 6

export const GRID_D: Record<FiberKind, number[]> = { myelinated: [1.5, 2.5, 3.5, 5, 7, 9, 11, 12.5], unmyelinated: [0.5, 0.9, 1.4] }
export const GRID_R = [0, 0.35, 0.6, 0.8, 0.97]

export interface Table {
  key: string
  radius: number
  points: Record<FiberKind, Response[][]> // [diameter][radius]
}

export const tableKey = (nerve: Nerve, config: Config, w: Waveform) => JSON.stringify([nerve.seed, config, w])

/** Response of one fiber position, by a coarse amplitude scan with each change refined by bisection. */
export function respond(kind: FiberKind, diameter: number, x: number, cuffRadius: number, config: Config, w: Waveform): Response {
  const d = discretise({ kind, diameter })
  const ve = profile(contacts(config), cuffRadius, x, 0, d.zs)
  const run = (a: number) => simulate(d, ve, a, w)
  const amps: number[] = []
  for (let a = MIN_UA; a <= MAX_UA * 1.0001; a *= STEP) amps.push(a)
  const outs = amps.map(run)
  const edges = (dir: 'up' | 'down'): Interval[] => {
    const res: Interval[] = []
    let start = -1
    const refine = (lo: number, hi: number, want: boolean) => {
      for (let i = 0; i < REFINE; i++) {
        const mid = Math.sqrt(lo * hi)
        if (run(mid)[dir] === want) hi = mid
        else lo = mid
      }
      return hi
    }
    for (let i = 0; i < amps.length; i++) {
      const on = outs[i][dir]
      if (on && start < 0) start = i === 0 ? amps[0] : refine(amps[i - 1], amps[i], true)
      if (!on && start >= 0) {
        res.push([start, refine(amps[i - 1], amps[i], false)])
        start = -1
      }
    }
    if (start >= 0) res.push([start, Infinity])
    return res
  }
  return { up: edges('up'), down: edges('down') }
}

/** One grid point to simulate: fiber kind, diameter and distance from the nerve's centre (cm). */
export interface Job {
  kind: FiberKind
  diameter: number
  x: number
}

/** The grid points of a table, in the order `assembleTable` expects their responses. */
export function gridJobs(nerve: Nerve): Job[] {
  const jobs: Job[] = []
  for (const kind of ['myelinated', 'unmyelinated'] as const) for (const D of GRID_D[kind]) for (const rr of GRID_R) jobs.push({ kind, diameter: D, x: rr * nerve.radius })
  return jobs
}

export function assembleTable(nerve: Nerve, config: Config, w: Waveform, responses: Response[]): Table {
  const points = { myelinated: [] as Response[][], unmyelinated: [] as Response[][] }
  let i = 0
  for (const kind of ['myelinated', 'unmyelinated'] as const)
    for (let d = 0; d < GRID_D[kind].length; d++) {
      points[kind].push(responses.slice(i, i + GRID_R.length))
      i += GRID_R.length
    }
  return { key: tableKey(nerve, config, w), radius: nerve.radius, points }
}

/** Builds a table in one thread (tests, and the worker pool's fallback). */
export function buildTable(nerve: Nerve, config: Config, w: Waveform, onProgress?: (done: number, total: number) => void): Table {
  const jobs = gridJobs(nerve)
  const out = jobs.map((j, i) => {
    const r = respond(j.kind, j.diameter, j.x, nerve.cuffRadius, config, w)
    onProgress?.(i + 1, jobs.length)
    return r
  })
  return assembleTable(nerve, config, w, out)
}

const bracket = (xs: number[], v: number) => {
  if (v <= xs[0]) return [0, 0, 0] as const
  for (let i = 0; i < xs.length - 1; i++) if (v <= xs[i + 1]) return [i, i + 1, (v - xs[i]) / (xs[i + 1] - xs[i])] as const
  return [xs.length - 1, xs.length - 1, 0] as const
}

/** Blends interval lists in log-amplitude when they have the same shape; otherwise takes the nearer one. */
/**
 * Interpolates a fiber's firing intervals between two grid points. When both have the same
 * structure, every edge is blended. When they differ (one has a block or a second window the other
 * lacks), the nearer point's structure is kept but its firing threshold, and its first block edge
 * where both have one, are still blended, so thresholds vary smoothly and both directions agree.
 */
function blend(a: Interval[], b: Interval[], f: number): Interval[] {
  if (!a.length || !b.length) return f < 0.5 ? a : b
  const mix = (p: number, q: number) => (p === Infinity || q === Infinity ? Infinity : Math.exp((1 - f) * Math.log(p) + f * Math.log(q)))
  if (a.length === b.length && a.every((iv, i) => (iv[1] === Infinity) === (b[i][1] === Infinity))) return a.map((iv, i) => [mix(iv[0], b[i][0]), mix(iv[1], b[i][1])])
  const out: Interval[] = (f < 0.5 ? a : b).map(([p, q]) => [p, q])
  out[0][0] = mix(a[0][0], b[0][0])
  if (a[0][1] !== Infinity && b[0][1] !== Infinity && out[0][1] !== Infinity) {
    const end = mix(a[0][1], b[0][1])
    if (out.length < 2 || end < out[1][0]) out[0][1] = end
  }
  if (out[0][1] <= out[0][0]) out[0][1] = out[0][0] * 1.0001
  return out
}
const blendResp = (a: Response, b: Response, f: number): Response => ({ up: blend(a.up, b.up, f), down: blend(a.down, b.down, f) })

export function fiberResponse(t: Table, f: Fiber): Response {
  const ds = GRID_D[f.kind]
  const [d0, d1, fd] = bracket(ds, f.diameter)
  const [r0, r1, fr] = bracket(GRID_R, Math.hypot(f.x, f.y) / t.radius)
  const g = t.points[f.kind]
  const lo = blendResp(g[d0][r0], g[d0][r1], fr)
  const hi = blendResp(g[d1][r0], g[d1][r1], fr)
  const r = blendResp(lo, hi, fd)
  const s = (ivs: Interval[]): Interval[] => ivs.map(([p, q]) => [p * f.jitter, q * f.jitter])
  return { up: s(r.up), down: s(r.down) }
}

export const within = (ivs: Interval[], a: number) => ivs.some(([p, q]) => a >= p && a < q)

export interface Recruitment {
  /** Per fiber, in nerve.fibers order. */
  fibers: { up: boolean; down: boolean }[]
  /** Share of each role's fibers whose spike gets out toward the brain / toward the organs (0–1). */
  up: Record<Fiber['role'], number>
  down: Record<Fiber['role'], number>
  /** Share of each type activated at all (either direction). */
  any: Record<Fiber['type'], number>
}

export function recruit(nerve: Nerve, responses: Response[], amplitude: number): Recruitment {
  const zero = () => ({ 'laryngeal-motor': 0, 'sensory-A': 0, cardiac: 0, 'sensory-C': 0 })
  const up = zero()
  const down = zero()
  const roleTotal = zero()
  const any = { A: 0, B: 0, C: 0 }
  const typeTotal = { A: 0, B: 0, C: 0 }
  const fibers = nerve.fibers.map((f, i) => {
    const o = { up: within(responses[i].up, amplitude), down: within(responses[i].down, amplitude) }
    roleTotal[f.role] += f.share
    typeTotal[f.type] += f.share
    if (o.up) up[f.role] += f.share
    if (o.down) down[f.role] += f.share
    if (o.up || o.down) any[f.type] += f.share
    return o
  })
  for (const k of Object.keys(up) as Fiber['role'][]) {
    up[k] /= roleTotal[k] || 1
    down[k] /= roleTotal[k] || 1
  }
  for (const k of ['A', 'B', 'C'] as const) any[k] /= typeTotal[k] || 1
  return { fibers, up, down, any }
}

/** Lowest amplitude that activates a given share of a fiber type (either direction), or Infinity. */
export function thresholdFor(nerve: Nerve, responses: Response[], type: Fiber['type'], share = 0.5): number {
  const starts = nerve.fibers
    .map((f, i) => (f.type === type ? Math.min(...[...responses[i].up, ...responses[i].down].map((iv) => iv[0]), Infinity) : NaN))
    .filter((v) => !Number.isNaN(v))
    .sort((a, b) => a - b)
  return starts[Math.min(starts.length - 1, Math.ceil(share * starts.length) - 1)]
}
