import test from 'node:test'
import assert from 'node:assert/strict'
import { FS, Generator, INITIAL, LANE, RANGE_UV, STRIDE, makeSubject, type ConfigPatch, type Side } from '../src/sim/model'
import { OnlineDetector, detectSeries, episodes, evaluate, median, splitWindow, type DetectorSettings } from '../src/dsp/seizure'
import { peak, welch } from '../src/dsp/spectrum'

/** Fingerprints of the first 38 lanes recorded before epilepsy was added: other conditions must not change. */
test('existing conditions keep identical samples', () => {
  const cases: [string, number, ConfigPatch, ConfigPatch | null, number][] = [
    ['pd', 7, {}, { stim: { on: true, amplitude: 2.5 }, medication: 'on', dyskinesia: true }, -1479627828],
    ['pd-adaptive', 11, { adaptive: { on: true }, stim: { on: true } }, { movement: 'right' }, 1130111046],
    ['dystonia', 5, { disorder: 'dystonia' }, { stim: { on: true } }, -561990280],
    ['tremor', 3, { disorder: 'tremor', movement: 'right' }, { stim: { on: true, contact: { L: 2 } } }, -584591660],
    ['directional', 9, { lead: 'directional' }, null, 1465726080],
  ]
  for (const [name, seed, cfg, later, expected] of cases) {
    const g = new Generator(seed, cfg)
    let h = 0
    for (let k = 0; k < 40; k++) {
      if (k === 20 && later) g.configure(later)
      const b = g.block(250)
      for (let i = 0; i < b.length / STRIDE; i++) for (let j = 0; j < 38; j++) h = (Math.imul(h, 31) + Math.round(b[i * STRIDE + j] * 1000)) | 0
    }
    assert.equal(h, expected, name)
  }
})

function record(seed: number, seconds: number, cfg: ConfigPatch = {}) {
  const g = new Generator(seed, { disorder: 'epilepsy', ...cfg })
  const n = seconds * FS
  const data = g.block(n)
  const lane = (i: number, l: number) => data[i * STRIDE + l]
  const pair = (side: Side, a: number, b: number) => {
    const base = side === 'L' ? 0 : 4
    return Float64Array.from({ length: n }, (_, i) => Math.max(-RANGE_UV, Math.min(RANGE_UV, lane(i, base + a) - lane(i, base + b))))
  }
  const truth = episodes(n, (i) => lane(i, LANE.seizureL) > 0 || lane(i, LANE.seizureR) > 0)
  return { g, n, lane, pair, truth }
}

test('seizures recur with realistic compressed timing and start on the focus side', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { g, n, lane, truth } = record(seed, 300)
    assert.ok(truth.length >= 3, `seed ${seed}: ${truth.length} seizures`)
    assert.ok(truth[0][0] < 21 * FS, 'the first seizure comes soon')
    for (const [a, b] of truth.filter(([, b]) => b < n)) assert.ok(b - a >= 13.5 * FS && b - a <= 24.5 * FS, `duration ${(b - a) / FS}`)
    for (let k = 1; k < truth.length; k++) assert.ok(truth[k][0] - truth[k - 1][1] >= 29 * FS && truth[k][0] - truth[k - 1][1] <= 66 * FS, 'gap')
    const focus = g.subject.focus === 'L' ? LANE.seizureL : LANE.seizureR
    const other = g.subject.focus === 'L' ? LANE.seizureR : LANE.seizureL
    const [a] = truth[0]
    assert.ok(lane(a, focus) > 0 && lane(a, other) === 0, 'onset on the focus side first')
    assert.ok(lane(a + 6 * FS, focus) > 2 * lane(a + 6 * FS, other), 'weaker after spreading')
  }
})

test('the seizure rhythm slows as it evolves', () => {
  const { g, pair, truth } = record(5, 120)
  const x = pair(g.subject.focus, 0, 3)
  const [a, b] = truth[0]
  const early = peak(welch(x.slice(a + 3 * FS, a + 7 * FS), 512), 2, 12).hz
  const late = peak(welch(x.slice(b - 4 * FS, b), 512), 2, 12).hz
  assert.ok(early > late + 1.5, `early ${early} late ${late}`)
  const onset = peak(welch(x.slice(a, a + 3 * FS), 256), 12, 30).hz
  assert.ok(onset >= 14 && onset <= 24, `onset fast activity ${onset}`)
})

const PRACTICAL_S = 180
const ok = (e: ReturnType<typeof evaluate>) => e.seizures >= 2 && e.missed === 0 && e.falseAlarms <= 1 && median(e.latencies) <= 6

test('a tuned detector on the right pair meets the practical for every patient; the default does not', () => {
  let defaultPasses = 0
  for (let seed = 1; seed <= 20; seed++) {
    const { g, n, pair, truth } = record(seed, PRACTICAL_S + 20)
    const warm = 20 * FS
    const { scored, ignored } = splitWindow(truth, warm, n)
    const side = g.subject.focus
    const candidates: DetectorSettings[] = []
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [0, 2], [1, 3]])
      for (const s of [
        { feature: 'band', window: 1, persistence: 1, threshold: 5 },
        { feature: 'band', window: 1, persistence: 1, threshold: 4 },
        { feature: 'linelength', window: 1, persistence: 2, threshold: 300 },
      ] as const)
        candidates.push({ ...s, side, a, b })
    const found = candidates.some((s) => ok(evaluate(detectSeries(pair(side, s.a, s.b), s, warm).detections, scored, FS, 2, ignored)))
    assert.ok(found, `seed ${seed}`)
    const d = INITIAL.detector
    if (ok(evaluate(detectSeries(pair(d.side, d.a, d.b), d, warm).detections, scored, FS, 2, ignored))) defaultPasses++
  }
  assert.ok(defaultPasses <= 4, `default passed ${defaultPasses} of 20`)
})

test('responsive stimulation fires bursts after detections, at most five per episode', () => {
  const detector = { feature: 'band', window: 1, persistence: 1, threshold: 5 } as const
  const s = makeSubject(3)
  const { lane, n, truth } = record(3, 200, { responsive: { on: true, amplitude: 2, burst: 0.2 }, detector: { ...detector, side: s.focus, a: 0, b: 2 } })
  const stim = s.focus === 'L' ? LANE.stimL : LANE.stimR
  const bursts = episodes(n, (i) => lane(i, stim) > 0)
  assert.ok(bursts.length >= truth.length, `${bursts.length} bursts for ${truth.length} seizures`)
  for (const [a, b] of bursts) {
    assert.ok(b - a === Math.round(0.2 * FS), 'burst length')
    assert.equal(lane(a, LANE.detect), 2)
  }
  for (const [a, b] of truth) assert.ok(bursts.filter(([x]) => x >= a && x < b + 2 * FS).length <= 5)
  // The other lead stays off.
  const other = s.focus === 'L' ? LANE.stimR : LANE.stimL
  assert.ok(Array.from({ length: n }, (_, i) => lane(i, other)).every((v) => v === 0))
})

test('the detector needs persistence, releases with hysteresis and can be re-armed', () => {
  const set: DetectorSettings = { feature: 'linelength', threshold: 100, window: 0.2, persistence: 0.5, side: 'L', a: 0, b: 2 }
  const det = new OnlineDetector(set)
  const big = (i: number) => 10 * Math.sin(i)
  let fired = -1
  for (let i = 0; i < 1000 && fired < 0; i++) if (det.step(big(i))) fired = i
  assert.ok(fired >= 0.5 * FS && fired < 0.8 * FS, `fired at ${fired}`)
  assert.ok(det.active)
  for (let i = 0; i < 1.5 * FS; i++) det.step(0)
  assert.equal(det.active, false)
  det.rearm()
  const e = evaluate([10, 300, 900], [[200, 400]], FS, 2)
  assert.deepEqual(e, { seizures: 1, caught: 1, missed: 0, falseAlarms: 2, latencies: [100 / FS] })
})

test('epilepsy traits are drawn on their own and stay in range', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = makeSubject(seed)
    assert.ok(s.focus === 'L' || s.focus === 'R')
    assert.ok(s.ictalHz >= 6 && s.ictalHz <= 8)
    assert.ok(s.responder >= 0 && s.responder <= 1)
  }
})
