/**
 * Single-fiber models: does a stimulus start a spike, and which way does it get out?
 *
 * Myelinated A and B fibers: a chain of nodes of Ranvier joined by perfectly insulated internodes
 * (McNeal-type cable), each node with the CRRSS mammalian sodium + leak membrane at 37 °C
 * (Sweeney et al. 1987), as used by Rattay and many stimulation studies. Unmyelinated C fibers:
 * a continuous Hodgkin–Huxley cable, with kinetics slowed to body-temperature mammalian C-fiber
 * behaviour (conduction near 1 m/s, long chronaxie). Both are teaching-grade reductions of models
 * such as MRG (McIntyre et al. 2002) and the Sundt and Tigerholm C-fiber models.
 *
 * Units: mV (relative to rest), ms, µA, µF, mS, cm.
 */
import { currentAt, duration, type Waveform } from './waveform'

export type FiberKind = 'myelinated' | 'unmyelinated'

export interface FiberGeometry {
  kind: FiberKind
  /** Fiber diameter, µm (outer, including myelin, for myelinated fibers). */
  diameter: number
}

export interface Outcome {
  /** A spike left the stimulated region toward the brain (cephalad, +z). */
  up: boolean
  /** A spike left the stimulated region toward the organs (caudal, −z). */
  down: boolean
}

/** Half-length of the simulated nerve segment, cm, centred on the cuff (myelinated, unmyelinated). */
export const HALF_SPAN = { myelinated: 1.2, unmyelinated: 0.7 }
/** Where a spike counts as having left the stimulated region, cm from the cuff centre. The cuff's outer contacts sit at ±0.25 cm. */
export const EXIT = 0.45
/** Below this, nothing is happening: once the stimulus is over and every compartment is this quiet, the run stops. */
const QUIET = 8

export interface Discretised {
  zs: Float64Array
  geometry: FiberGeometry
}

export function discretise(g: FiberGeometry): Discretised {
  if (g.kind === 'myelinated') {
    const L = (100 * g.diameter) / 1e4 // internode, cm
    const n = Math.floor(HALF_SPAN.myelinated / L)
    const zs = new Float64Array(2 * n + 1)
    // A small offset so the cuff centre does not always sit exactly on a node.
    const off = L * 0.37
    for (let i = 0; i < zs.length; i++) zs[i] = (i - n) * L + off
    return { zs, geometry: g }
  }
  const dx = 0.0125 // 125 µm, about a third of the length constant
  const n = Math.round(HALF_SPAN.unmyelinated / dx)
  const zs = new Float64Array(2 * n + 1)
  for (let i = 0; i < zs.length; i++) zs[i] = (i - n) * dx
  return { zs, geometry: g }
}

// --- CRRSS node (Sweeney et al. 1987), rates per ms at 37 °C, V relative to rest. ---
const am = (v: number) => (97 + 0.363 * v) / (1 + Math.exp((31 - v) / 5.3))
const bm = (v: number) => am(v) / Math.exp((v - 23.8) / 4.17)
const bh = (v: number) => 15.6 / (1 + Math.exp((24 - v) / 10))
const ah = (v: number) => bh(v) / Math.exp((v - 5.5) / 5)
const G_NA = 1445
const G_L = 128
const E_NA = 115
const E_L = -0.01
/**
 * Nodal capacitance (µF/cm²) and axoplasm resistivity (kΩ·cm). The plain CRRSS values (2.5, 0.07)
 * give a chronaxie near 0.04 ms, far shorter than the 0.1–0.2 ms measured for large mammalian
 * fibers, which would flatten the strength–duration curve. Raising Cm (standing in for the
 * paranodal and internodal charging the full MRG model adds) gives chronaxies of about 0.09 ms
 * (A) and 0.14 ms (B), and lowering ρi brings conduction back to about 4 × diameter.
 */
const CM_NODE = 7.5
const RHO_I = 0.045 // kΩ·cm (45 Ω·cm)

// --- Hodgkin–Huxley, rates per ms at 6.3 °C, V relative to rest. ---
const hhAm = (v: number) => (Math.abs(25 - v) < 1e-6 ? 1 : (0.1 * (25 - v)) / (Math.exp((25 - v) / 10) - 1))
const hhBm = (v: number) => 4 * Math.exp(-v / 18)
const hhAh = (v: number) => 0.07 * Math.exp(-v / 20)
const hhBh = (v: number) => 1 / (Math.exp((30 - v) / 10) + 1)
const hhAn = (v: number) => (Math.abs(10 - v) < 1e-6 ? 0.1 : (0.01 * (10 - v)) / (Math.exp((10 - v) / 10) - 1))
const hhBn = (v: number) => 0.125 * Math.exp(-v / 80)
/** Kinetic speed-up from the squid's 6.3 °C, chosen so C fibers conduct near 1 m/s with a ms-scale chronaxie. */
export const C_PHI = 5
const C_RHO_I = 0.05 // kΩ·cm

const SPIKE = 50 // mV above rest

/** Thomas algorithm for a symmetric tridiagonal system with constant off-diagonal −c. */
function solve(diag: Float64Array, c: number, rhs: Float64Array, out: Float64Array, scratch: Float64Array) {
  const n = diag.length
  scratch[0] = -c / diag[0]
  out[0] = rhs[0] / diag[0]
  for (let i = 1; i < n; i++) {
    const m = diag[i] + c * scratch[i - 1]
    scratch[i] = -c / m
    out[i] = (rhs[i] + c * out[i - 1]) / m
  }
  for (let i = n - 2; i >= 0; i--) out[i] -= scratch[i] * out[i + 1]
}

/**
 * Simulates one fiber for a stimulus whose extracellular potential is `ve(z) × amplitude × waveform(t)`.
 * `veUnit` is the potential profile at the fiber's compartments for 1 µA of stimulus (mV).
 */
export function simulate(d: Discretised, veUnit: Float64Array, amplitude: number, w: Waveform): Outcome {
  return d.geometry.kind === 'myelinated' ? runMyelinated(d, veUnit, amplitude, w) : runUnmyelinated(d, veUnit, amplitude, w)
}

function exitIndices(zs: Float64Array) {
  let lo = 0
  let hi = zs.length - 1
  for (let i = 0; i < zs.length; i++) if (zs[i] <= -EXIT) lo = i
  for (let i = zs.length - 1; i >= 0; i--) if (zs[i] >= EXIT) hi = i
  return { lo, hi }
}

function runMyelinated(d: Discretised, veUnit: Float64Array, amp: number, w: Waveform): Outcome {
  const D = d.geometry.diameter / 1e4
  const dAx = 0.7 * D
  const L = 100 * D
  const area = Math.PI * dAx * 1e-4 // node length 1 µm
  const cap = CM_NODE * area
  const ga = (Math.PI * dAx * dAx) / (4 * RHO_I * L)
  const n = d.zs.length
  const dt = 0.002
  const tEnd = duration(w) + 0.4 + (1.6 * EXIT) / (MYELINATED_VELOCITY(d.geometry.diameter) / 10) // ms; v in cm/ms = (m/s)/10
  const quietAfter = duration(w) + 0.3
  const v = new Float64Array(n)
  const m = new Float64Array(n).fill(am(0) / (am(0) + bm(0)))
  const h = new Float64Array(n).fill(ah(0) / (ah(0) + bh(0)))
  const diag = new Float64Array(n)
  const rhs = new Float64Array(n)
  const next = new Float64Array(n)
  const scratch = new Float64Array(n)
  const { lo, hi } = exitIndices(d.zs)
  let up = false
  let down = false
  for (let t = 0; t < tEnd; t += dt) {
    const s = currentAt(w, t + dt / 2, amp)
    for (let i = 0; i < n; i++) {
      const vi = v[i]
      const a1 = am(vi)
      const b1 = bm(vi)
      const a2 = ah(vi)
      const b2 = bh(vi)
      const mi = a1 / (a1 + b1)
      const hi2 = a2 / (a2 + b2)
      m[i] = mi + (m[i] - mi) * Math.exp(-dt * (a1 + b1))
      h[i] = hi2 + (h[i] - hi2) * Math.exp(-dt * (a2 + b2))
      const gna = G_NA * m[i] * m[i] * h[i]
      const left = i > 0 ? 1 : 0
      const right = i < n - 1 ? 1 : 0
      diag[i] = cap / dt + ga * (left + right) + area * (gna + G_L)
      // Activating function: second difference of the extracellular potential.
      let act = 0
      if (left) act += veUnit[i - 1] - veUnit[i]
      if (right) act += veUnit[i + 1] - veUnit[i]
      rhs[i] = (cap / dt) * vi + ga * act * s + area * (gna * E_NA + G_L * E_L)
    }
    solve(diag, ga, rhs, next, scratch)
    v.set(next)
    if (v[lo] > SPIKE) down = true
    if (v[hi] > SPIKE) up = true
    if (up && down) break
    if (t > quietAfter && quiet(v)) break
  }
  return { up, down }
}

function quiet(v: Float64Array) {
  for (let i = 0; i < v.length; i++) if (v[i] > QUIET) return false
  return true
}

function runUnmyelinated(d: Discretised, veUnit: Float64Array, amp: number, w: Waveform): Outcome {
  const D = d.geometry.diameter / 1e4
  const dx = d.zs[1] - d.zs[0]
  const area = Math.PI * D * dx
  const cap = 1 * area
  const ga = (Math.PI * D * D) / (4 * C_RHO_I * dx)
  const n = d.zs.length
  const dt = 0.025
  const tEnd = duration(w) + 2 + (1.6 * EXIT) / (C_VELOCITY(d.geometry.diameter) / 10)
  const quietAfter = duration(w) + 1.5
  const v = new Float64Array(n)
  const m0 = hhAm(0) / (hhAm(0) + hhBm(0))
  const h0 = hhAh(0) / (hhAh(0) + hhBh(0))
  const n0 = hhAn(0) / (hhAn(0) + hhBn(0))
  const m = new Float64Array(n).fill(m0)
  const h = new Float64Array(n).fill(h0)
  const k = new Float64Array(n).fill(n0)
  const diag = new Float64Array(n)
  const rhs = new Float64Array(n)
  const next = new Float64Array(n)
  const scratch = new Float64Array(n)
  const { lo, hi } = exitIndices(d.zs)
  let up = false
  let down = false
  for (let t = 0; t < tEnd; t += dt) {
    const s = currentAt(w, t + dt / 2, amp)
    for (let i = 0; i < n; i++) {
      const vi = v[i]
      const a1 = C_PHI * hhAm(vi)
      const b1 = C_PHI * hhBm(vi)
      const a2 = C_PHI * hhAh(vi)
      const b2 = C_PHI * hhBh(vi)
      const a3 = C_PHI * hhAn(vi)
      const b3 = C_PHI * hhBn(vi)
      m[i] = a1 / (a1 + b1) + (m[i] - a1 / (a1 + b1)) * Math.exp(-dt * (a1 + b1))
      h[i] = a2 / (a2 + b2) + (h[i] - a2 / (a2 + b2)) * Math.exp(-dt * (a2 + b2))
      k[i] = a3 / (a3 + b3) + (k[i] - a3 / (a3 + b3)) * Math.exp(-dt * (a3 + b3))
      const gna = 120 * m[i] ** 3 * h[i]
      const gk = 36 * k[i] ** 4
      const gl = 0.3
      const left = i > 0 ? 1 : 0
      const right = i < n - 1 ? 1 : 0
      diag[i] = cap / dt + ga * (left + right) + area * (gna + gk + gl)
      let act = 0
      if (left) act += veUnit[i - 1] - veUnit[i]
      if (right) act += veUnit[i + 1] - veUnit[i]
      rhs[i] = (cap / dt) * vi + ga * act * s + area * (gna * 115 + gk * -12 + gl * 10.6)
    }
    solve(diag, ga, rhs, next, scratch)
    v.set(next)
    if (v[lo] > SPIKE) down = true
    if (v[hi] > SPIKE) up = true
    if (up && down) break
    if (t > quietAfter && quiet(v)) break
  }
  return { up, down }
}

/** Conduction velocity, m/s, as the models produce it. Myelinated: about 4.1 × diameter (measured ratios run from about 4.5 to 6). Unmyelinated: ∝ √diameter, 0.5–0.9 m/s. */
export function velocity(g: FiberGeometry): number {
  return g.kind === 'myelinated' ? MYELINATED_VELOCITY(g.diameter) : C_VELOCITY(g.diameter)
}
export const C_VELOCITY = (diameter: number) => 0.7 * Math.sqrt(diameter)
export const MYELINATED_VELOCITY = (diameter: number) => 4.07 * diameter

/**
 * Measures the model's own conduction velocity by starting a spike at one end with an
 * intracellular pulse and timing it between two points. Used by the tests to keep `velocity` honest.
 */
export function measuredVelocity(g: FiberGeometry): number {
  const d = discretise(g)
  const n = d.zs.length
  const myel = g.kind === 'myelinated'
  const D = g.diameter / 1e4
  const dAx = myel ? 0.7 * D : D
  const dx = myel ? 100 * D : d.zs[1] - d.zs[0]
  const area = myel ? Math.PI * dAx * 1e-4 : Math.PI * D * dx
  const cap = (myel ? CM_NODE : 1) * area
  const ga = (Math.PI * dAx * dAx) / (4 * (myel ? RHO_I : C_RHO_I) * dx)
  const dt = myel ? 0.002 : 0.02
  const v = new Float64Array(n)
  const st = myel
    ? { m: new Float64Array(n).fill(am(0) / (am(0) + bm(0))), h: new Float64Array(n).fill(ah(0) / (ah(0) + bh(0))), k: new Float64Array(n) }
    : {
        m: new Float64Array(n).fill(hhAm(0) / (hhAm(0) + hhBm(0))),
        h: new Float64Array(n).fill(hhAh(0) / (hhAh(0) + hhBh(0))),
        k: new Float64Array(n).fill(hhAn(0) / (hhAn(0) + hhBn(0))),
      }
  const diag = new Float64Array(n)
  const rhs = new Float64Array(n)
  const next = new Float64Array(n)
  const scratch = new Float64Array(n)
  const iA = Math.floor(n * 0.4)
  const iB = Math.floor(n * 0.8)
  let tA = -1
  let tB = -1
  for (let t = 0; t < 120 && tB < 0; t += dt) {
    for (let i = 0; i < n; i++) {
      const vi = v[i]
      let gion: number
      let eion: number
      if (myel) {
        const a1 = am(vi), b1 = bm(vi), a2 = ah(vi), b2 = bh(vi)
        st.m[i] = a1 / (a1 + b1) + (st.m[i] - a1 / (a1 + b1)) * Math.exp(-dt * (a1 + b1))
        st.h[i] = a2 / (a2 + b2) + (st.h[i] - a2 / (a2 + b2)) * Math.exp(-dt * (a2 + b2))
        const gna = G_NA * st.m[i] ** 2 * st.h[i]
        gion = gna + G_L
        eion = gna * E_NA + G_L * E_L
      } else {
        const a1 = C_PHI * hhAm(vi), b1 = C_PHI * hhBm(vi), a2 = C_PHI * hhAh(vi), b2 = C_PHI * hhBh(vi), a3 = C_PHI * hhAn(vi), b3 = C_PHI * hhBn(vi)
        st.m[i] = a1 / (a1 + b1) + (st.m[i] - a1 / (a1 + b1)) * Math.exp(-dt * (a1 + b1))
        st.h[i] = a2 / (a2 + b2) + (st.h[i] - a2 / (a2 + b2)) * Math.exp(-dt * (a2 + b2))
        st.k[i] = a3 / (a3 + b3) + (st.k[i] - a3 / (a3 + b3)) * Math.exp(-dt * (a3 + b3))
        const gna = 120 * st.m[i] ** 3 * st.h[i]
        const gk = 36 * st.k[i] ** 4
        gion = gna + gk + 0.3
        eion = gna * 115 + gk * -12 + 0.3 * 10.6
      }
      const left = i > 0 ? 1 : 0
      const right = i < n - 1 ? 1 : 0
      diag[i] = cap / dt + ga * (left + right) + area * gion
      // A brief intracellular current into the first compartments starts the spike.
      const inj = t < 0.3 && i < 3 ? (myel ? 4000 : 400) * area : 0
      rhs[i] = (cap / dt) * vi + area * eion + inj
    }
    solve(diag, ga, rhs, next, scratch)
    v.set(next)
    if (tA < 0 && v[iA] > SPIKE) tA = t
    if (tB < 0 && v[iB] > SPIKE) tB = t
  }
  if (tA < 0 || tB < 0) return 0
  return ((d.zs[iB] - d.zs[iA]) / (tB - tA)) * 10 // cm/ms → m/s
}
