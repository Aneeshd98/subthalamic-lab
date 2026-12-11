/**
 * Checks the vagus engine against behaviour reported in the literature. Each test names its source.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { measuredVelocity, velocity } from '../vagus/sim/fibers'
import { makeNerve } from '../vagus/sim/nerve'
import { buildTable, fiberResponse, recruit, respond, thresholdFor, type Response } from '../vagus/sim/population'
import { ecap, FAST_MS, latency, SLOW_MS } from '../vagus/sim/ecap'
import { markers } from '../vagus/sim/markers'
import type { Waveform } from '../vagus/sim/waveform'

const CUFF = 0.165
const NEAR = 0.13
const MID = 0.06
const first = (r: Response) => Math.min(...[...r.up, ...r.down].map((iv) => iv[0]), Infinity)
const thr = (kind: 'myelinated' | 'unmyelinated', D: number, x: number, w: Waveform, cfg: Parameters<typeof respond>[4] = 'monopolar') =>
  first(respond(kind, D, x, CUFF, cfg, w))

test('conduction velocity matches the model it summarises', () => {
  for (const D of [2, 6, 12]) {
    const m = measuredVelocity({ kind: 'myelinated', diameter: D })
    assert.ok(Math.abs(m / velocity({ kind: 'myelinated', diameter: D }) - 1) < 0.12, `A ${D} µm: ${m}`)
  }
  for (const D of [0.5, 1.2]) {
    const m = measuredVelocity({ kind: 'unmyelinated', diameter: D })
    assert.ok(Math.abs(m / velocity({ kind: 'unmyelinated', diameter: D }) - 1) < 0.15, `C ${D} µm: ${m}`)
    assert.ok(m > 0.4 && m < 1.2, 'C fibers conduct at about 0.5–1 m/s')
  }
})

test('inverse recruitment: large fibers first, C fibers last (Woodbury 1990; Chang 2020)', () => {
  const w: Waveform = { shape: 'rect', width: 0.5 }
  const a = thr('myelinated', 10, MID, w)
  const b = thr('myelinated', 2.5, MID, w)
  const c = thr('unmyelinated', 1, MID, w)
  assert.ok(a < b && b < c, `A ${a} < B ${b} < C ${c}`)
  assert.ok(c / a > 8, 'C needs about an order of magnitude more current than A')
})

test('strength–duration: short pulses need more current, and small fibers have longer chronaxies', () => {
  // Weiss: charge Q = I·pw = Irh·(pw + chronaxie), so chronaxie = intercept / slope.
  const chronaxie = (kind: 'myelinated' | 'unmyelinated', D: number, pws: [number, number]) => {
    const [p1, p2] = pws
    const q1 = thr(kind, D, MID, { shape: 'rect', width: p1 }) * p1
    const q2 = thr(kind, D, MID, { shape: 'rect', width: p2 }) * p2
    const slope = (q2 - q1) / (p2 - p1)
    return (q1 - slope * p1) / slope
  }
  const a = chronaxie('myelinated', 10, [0.05, 0.1])
  const b = chronaxie('myelinated', 2.5, [0.05, 0.1])
  const c = chronaxie('unmyelinated', 1, [0.5, 1])
  assert.ok(thr('myelinated', 10, MID, { shape: 'rect', width: 0.05 }) > thr('myelinated', 10, MID, { shape: 'rect', width: 0.25 }))
  assert.ok(a < b && b < c, `chronaxie A ${a.toFixed(3)} < B ${b.toFixed(3)} < C ${c.toFixed(3)} ms`)
})

test('fibers near the contact have lower thresholds (current–distance)', () => {
  const w: Waveform = { shape: 'rect', width: 0.1 }
  assert.ok(thr('myelinated', 10, NEAR, w) < thr('myelinated', 10, 0, w))
})

test('a depolarising prepulse raises near large-fiber thresholds most (Grill & Mortimer 1997; Vuckovic 2008)', () => {
  const rect: Waveform = { shape: 'rect', width: 0.1 }
  const pre: Waveform = { shape: 'prepulse', width: 0.1, preAmp: 300, preWidth: 0.5 }
  const rise = (D: number, x: number) => thr('myelinated', D, x, pre) / thr('myelinated', D, x, rect)
  assert.ok(rise(10, NEAR) > 1.1, `near A threshold rises: ×${rise(10, NEAR).toFixed(2)}`)
  assert.ok(rise(10, NEAR) > rise(10, 0) + 0.05, 'more than for the same fiber deep in the nerve')
  assert.ok(rise(10, NEAR) > rise(2.5, NEAR) + 0.05, 'more than for a small fiber at the same spot')
  const pc = { shape: 'prepulse', width: 0.5, preAmp: 300, preWidth: 0.5 } as const
  const c = thr('unmyelinated', 1, NEAR, pc) / thr('unmyelinated', 1, NEAR, { shape: 'rect', width: 0.5 })
  assert.ok(c < 1.05, `C threshold barely moves (×${c.toFixed(2)})`)
})

test('a hyperpolarising prepulse is the wrong way round: no selective rise', () => {
  const w: Waveform = { shape: 'rect', width: 0.1 }
  const hyp: Waveform = { shape: 'prepulse', width: 0.1, preAmp: -300, preWidth: 0.5 }
  const dep: Waveform = { shape: 'prepulse', width: 0.1, preAmp: 300, preWidth: 0.5 }
  const base = thr('myelinated', 10, NEAR, w)
  const h = thr('myelinated', 10, NEAR, hyp) / base
  assert.ok(h < 1.08, `hyperpolarising: ×${h.toFixed(2)}`)
  assert.ok(thr('myelinated', 10, NEAR, dep) / base > h + 0.05, 'the depolarising prepulse raises it far more')
})

test('a too-strong prepulse fires the fiber by itself', () => {
  const w: Waveform = { shape: 'prepulse', width: 0.1, preAmp: 600, preWidth: 0.5 }
  assert.equal(thr('myelinated', 10, NEAR, w), 40)
})

test('anodal block stops large fibers at lower currents than small ones (Fang & Mortimer 1991)', () => {
  const w: Waveform = { shape: 'quasiTrap', width: 0.35, decay: 0.3 }
  const a = respond('myelinated', 10, MID, CUFF, 'tripolar', w)
  const b = respond('myelinated', 2.5, MID, CUFF, 'tripolar', w)
  assert.ok(Number.isFinite(a.down[0][1]), 'A is blocked above some current')
  assert.ok(a.down[0][1] < b.down[0][0], `A blocked (${Math.round(a.down[0][1])} µA) before B even fires (${Math.round(b.down[0][0])} µA)`)
})

test('a bipolar cuff blocks spikes toward its anode only (Sweeney & Mortimer 1986)', () => {
  const w: Waveform = { shape: 'quasiTrap', width: 0.35, decay: 0.3 }
  const r = respond('myelinated', 10, MID, CUFF, 'bipolar-cathode-brain', w)
  const amp = 3000
  const inn = (ivs: [number, number][]) => ivs.some(([p, q]) => amp >= p && amp < q)
  assert.ok(inn(r.up), 'toward the brain (cathode side) the spike gets out')
  assert.ok(!inn(r.down), 'toward the organs (anode side) it is blocked')
})

test('far above threshold a monopolar cuff blocks large fibers near it (cathodal block)', () => {
  const r = respond('myelinated', 12.5, NEAR, CUFF, 'monopolar', { shape: 'rect', width: 0.5 })
  const [from, to] = r.down[0]
  assert.ok(Number.isFinite(to) && to / from > 4 && to / from < 15, `fires from ${Math.round(from)} µA, blocked from ${Math.round(to)} µA`)
})

test('a subject is the same every time for the same seed, and different for another', () => {
  assert.deepEqual(makeNerve(7), makeNerve(7))
  assert.notDeepEqual(makeNerve(7).fibers[0], makeNerve(8).fibers[0])
})

test('population: recruitment order, eCAP latencies and organ markers', () => {
  const nerve = makeNerve(3)
  const w: Waveform = { shape: 'rect', width: 0.5 }
  const table = buildTable(nerve, 'monopolar', w)
  const responses = nerve.fibers.map((f) => fiberResponse(table, f))
  const tA = thresholdFor(nerve, responses, 'A')
  const tB = thresholdFor(nerve, responses, 'B')
  const tC = thresholdFor(nerve, responses, 'C')
  assert.ok(tA < tB && tB < tC, `median thresholds A ${tA} < B ${tB} < C ${tC}`)

  const low = recruit(nerve, responses, tA * 1.5)
  const high = recruit(nerve, responses, Math.min(tC * 2, 25000))
  assert.ok(low.any.A > 0.5 && low.any.C === 0)
  assert.ok(high.any.C > 0.5)
  const mLow = markers(nerve, low)
  const mHigh = markers(nerve, high)
  assert.ok(mLow.emgUv > 100 && mLow.breathPct === 0, 'EMG before breathing changes')
  assert.ok(mHigh.hrPct < mLow.hrPct && mHigh.breathPct > 0)

  assert.ok(latency('myelinated', 10) < latency('myelinated', 2.5) && latency('myelinated', 2.5) < latency('unmyelinated', 1))
  const fast = ecap(nerve, high, Math.min(tC * 2, 25000), FAST_MS, { noise: 0 })
  const slow = ecap(nerve, high, Math.min(tC * 2, 25000), SLOW_MS, { noise: 0 })
  const peakAt = (tr: { t: Float64Array; uv: Float64Array }, from: number, to: number) => {
    let best = 0
    let at = NaN
    tr.t.forEach((t, i) => {
      if (t >= from && t <= to && Math.abs(tr.uv[i]) > best) {
        best = Math.abs(tr.uv[i])
        at = t
      }
    })
    return { best, at }
  }
  const mid = ecap(nerve, recruit(nerve, responses, tA * 3), tA * 3, FAST_MS, { noise: 0 })
  assert.ok(peakAt(mid, 0.3, 1).best > 50, 'A volley in the first millisecond')
  assert.ok(peakAt(fast, 1.2, 4).best > 5, 'B volley after it')
  assert.ok(peakAt(slow, 30, 75).best > 1, 'C volley tens of milliseconds later')
  const none = ecap(nerve, recruit(nerve, responses, 50), 50, FAST_MS, { noise: 0 })
  assert.ok(peakAt(none, 0.3, 4).best < 5, 'nothing below threshold but the artifact tail')
})

test('3D spikes: blocked ones stop at the anode on their side, the rest leave the segment', async () => {
  const { planSpikes, sceneX, displaySpeed } = await import('../vagus/three/NerveScene')
  const { CONTACT_Z } = await import('../vagus/sim/electrode')
  const nerve = makeNerve(5)
  const i = nerve.fibers.findIndex((f) => f.type === 'A')
  const fibers = nerve.fibers.map(() => ({ up: false, down: false }))
  fibers[i] = { up: true, down: false }
  const rec = { fibers } as unknown as Parameters<typeof planSpikes>[1]
  const spikes = planSpikes(nerve, rec, 'bipolar-cathode-brain')
  assert.equal(spikes.length, 2)
  const up = spikes.find((s) => s.dir === -1)!
  const down = spikes.find((s) => s.dir === 1)!
  assert.equal(up.x0, sceneX(CONTACT_Z.brain), 'starts at the cathode')
  assert.ok(!up.blocked && up.x1 < -10, 'toward the brain it gets out')
  assert.ok(down.blocked && down.x1 === sceneX(CONTACT_Z.organs), 'toward the organs it stops at the anode')
  assert.ok(displaySpeed(60) / displaySpeed(0.7) > 4, 'A still visibly faster than C')
})

test('a monopolar cuff sends each fiber both ways at ordinary currents (interpolation keeps directions in step)', () => {
  const nerve = makeNerve(1)
  for (const width of [0.25, 0.5]) {
    const t = buildTable(nerve, 'monopolar', { shape: 'rect', width })
    const r = nerve.fibers.map((f) => fiberResponse(t, f))
    for (const a of [300, 600, 1000, 2000]) {
      const oneWay = recruit(nerve, r, a).fibers.filter((f) => f.up !== f.down).length
      assert.equal(oneWay, 0, `${width} ms, ${a} µA: ${oneWay} one-way fibers`)
    }
  }
})
