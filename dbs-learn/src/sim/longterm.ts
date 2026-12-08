/**
 * Long-term seizure outcome after implanting a neurostimulator for drug-resistant focal epilepsy.
 * Median curves follow the published trial reports: scheduled anterior thalamic (ANT) stimulation
 * (SANTE: 40% median reduction at the end of the 3-month blinded phase, 41% at 1 year and 69% at
 * 5 years) and responsive neurostimulation (pivotal trial: 38% at the end of the blinded phase;
 * open-label follow-up 44% at 1 year, 53% at 2 years and 75% at 9 years). Follow-up after the
 * blinded phase was open-label and lost some patients, so these medians flatter the average person.
 * Each virtual person's curve is the median scaled by their own responsiveness, with month-to-month
 * variation. Teaching model only.
 */
import { randomGenerator, type Subject } from './model'

export type Therapy = 'ant' | 'rns'
/** Published median seizure reduction (fraction) at years after stimulation began. */
export const MEDIAN: Record<Therapy, [number, number][]> = {
  ant: [
    [0, 0],
    [0.25, 0.4],
    [1, 0.41],
    [5, 0.69],
  ],
  rns: [
    [0, 0],
    [0.25, 0.38],
    [1, 0.44],
    [2, 0.53],
    [9, 0.75],
  ],
}
/** Years of published follow-up for each therapy: curves stop there. */
export const FOLLOW_UP: Record<Therapy, number> = { ant: 5, rns: 9 }
export const THERAPY_NAME: Record<Therapy, string> = { ant: 'Scheduled ANT DBS', rns: 'Responsive stimulation' }
/** The median responsiveness of the virtual population, so that the typical person follows the median curve. */
export const TYPICAL_RESPONDER = 0.6

export function medianReduction(therapy: Therapy, years: number) {
  const pts = MEDIAN[therapy]
  if (years >= pts.at(-1)![0]) return pts.at(-1)![1]
  const k = pts.findIndex(([t]) => t > years)
  const [t0, r0] = pts[k - 1],
    [t1, r1] = pts[k]
  return r0 + ((r1 - r0) * (years - t0)) / (t1 - t0)
}

/** Monthly seizure counts as a fraction of baseline, one per month up to the therapy's follow-up. */
export function personCurve(subject: Pick<Subject, 'seed' | 'responder'>, therapy: Therapy) {
  const r = randomGenerator(subject.seed ^ (therapy === 'ant' ? 0x10a7 : 0x10a8))
  const months = Math.round(FOLLOW_UP[therapy] * 12)
  const factor = subject.responder / TYPICAL_RESPONDER
  let drift = 0
  return Array.from({ length: months + 1 }, (_, m) => {
    drift = 0.7 * drift + 0.3 * (r() - 0.5)
    const reduction = Math.min(0.97, medianReduction(therapy, m / 12) * factor)
    return Math.max(0.02, (1 - reduction) * (1 + 0.35 * drift))
  })
}
