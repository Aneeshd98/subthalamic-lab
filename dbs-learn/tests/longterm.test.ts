import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSubject } from '../src/sim/model'
import { FOLLOW_UP, medianReduction, personCurve } from '../src/sim/longterm'

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b)
  return s[s.length >> 1]
}

test('median curves pass through the published values', () => {
  assert.equal(medianReduction('ant', 5), 0.69)
  assert.equal(medianReduction('ant', 1), 0.41)
  assert.equal(medianReduction('rns', 9), 0.75)
  assert.equal(medianReduction('rns', 2), 0.53)
  assert.ok(Math.abs(medianReduction('rns', 1.5) - 0.485) < 1e-9)
})

test('the virtual population follows the published medians, with non-responders', () => {
  const people = Array.from({ length: 400 }, (_, i) => makeSubject(i + 1))
  for (const therapy of ['ant', 'rns'] as const) {
    const last = FOLLOW_UP[therapy] * 12
    // Average a year of months to remove month-to-month variation.
    const year = (curve: number[], m: number) => curve.slice(m - 6, m + 1).reduce((a, b) => a + b, 0) / 7
    const reductions = people.map((p) => 1 - year(personCurve(p, therapy), last))
    const expected = medianReduction(therapy, FOLLOW_UP[therapy])
    assert.ok(Math.abs(median(reductions) - expected) < 0.08, `${therapy}: ${median(reductions)} vs ${expected}`)
    const nonResponders = reductions.filter((r) => r < 0.5).length / people.length
    assert.ok(nonResponders > 0.15 && nonResponders < 0.45, `${therapy}: ${nonResponders} below 50%`)
  }
})
