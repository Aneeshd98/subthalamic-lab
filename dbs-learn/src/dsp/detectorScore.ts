/**
 * Scores the seizure detector on the recording, shared by the detector panel and the practical:
 * the current settings are replayed over the time they (and the patient's condition and responsive
 * mode) have been unchanged, up to SCORE_MAX_S, against the simulator's true seizure times.
 */
import { FS, LANE } from '../sim/model'
import { rowNamed, type SignalStore } from './store'
import { detectSeries, episodes, evaluate, splitWindow, type DetectorSettings } from './seizure'

/** Seconds of history the detector replays before the scored window, so its feature has settled. */
const WARM_S = 20
export const SCORE_MAX_S = 300
export const PRACTICAL_DETECT_S = 180
export const PRACTICAL_LATENCY_S = 6

export const detectorRow = (d: Pick<DetectorSettings, 'side' | 'a' | 'b'>) => rowNamed(`${d.side} ${d.a}–${d.b}`)!

/** True seizures in [from, to), as absolute sample intervals. */
export function trueSeizures(store: SignalStore, from: number, to: number): [number, number][] {
  const a = Math.max(store.start, from)
  return episodes(Math.max(0, to - a), (i) => store.at(a + i, LANE.seizureL) > 0 || store.at(a + i, LANE.seizureR) > 0).map(([s, e]) => [a + s, a + e])
}

export function scoreDetector(store: SignalStore, end: number) {
  const d = store.configAt(end - 1).detector
  const settled = store.settledFor(end, (c) => JSON.stringify([c.detector, c.disorder, c.responsive.on]))
  const from = Math.max(store.start + Math.min(WARM_S * FS, Math.max(0, end - store.start) >> 1), end - Math.min(settled, SCORE_MAX_S * FS))
  const lo = Math.max(store.start, from - WARM_S * FS)
  const { feature, detections } = detectSeries(store.range(lo, end, detectorRow(d)), d, from - lo)
  const { scored, ignored } = splitWindow(trueSeizures(store, from - 30 * FS, end), from, end)
  return { from, settings: d, feature, detections, evaluation: evaluate(detections, scored, FS, 2, ignored), seconds: (end - from) / FS }
}
