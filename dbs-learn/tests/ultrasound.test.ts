import test from 'node:test'
import assert from 'node:assert/strict'
import { AIM_LIMIT, CAPSULE_ML, VC_AP, effect, fusPatient, landing, severity } from '../src/sim/ultrasound'

const grid: number[] = []
for (let v = -AIM_LIMIT; v <= AIM_LIMIT + 1e-9; v += 0.5) grid.push(v)

test('every patient has an aim that controls tremor without lasting side effects', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const p = fusPatient(seed)
    const good = grid.some((ap) =>
      grid.some((ml) => {
        const e = effect(p, landing(p, { ap, ml }), 'lesion', 'month3')
        return e.tremor <= 0.3 && e.paresthesia < 0.1 && e.weakness < 0.1 && e.unsteady < 0.1
      }),
    )
    assert.ok(good, `seed ${seed}`)
  }
})

test('a test sonication is partial and reversible; a lesion is stronger', () => {
  const p = fusPatient(4)
  const t = effect(p, p.best, 'test'),
    l = effect(p, p.best, 'lesion', 'month3')
  assert.ok(t.tremor > 0.3 && t.tremor < 0.5, `test ${t.tremor}`)
  assert.ok(l.tremor < 0.15, `lesion ${l.tremor}`)
  assert.deepEqual(effect(p, p.best, 'align'), { tremor: 1, paresthesia: 0, weakness: 0, unsteady: 0 })
})

test('heat reaching Vc causes tingling, heat reaching the capsule causes weakness', () => {
  const p = fusPatient(9)
  const back = effect(p, { ap: VC_AP + 0.8, ml: 0 }, 'test')
  const side = effect(p, { ap: 0, ml: CAPSULE_ML - 0.8 }, 'test')
  assert.ok(back.paresthesia > 0.1 && back.weakness === 0)
  assert.ok(side.weakness > 0.1 && side.paresthesia === 0)
})

test('swelling makes side effects larger the day after than at three months', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const p = fusPatient(seed)
    const at = landing(p, { ap: -0.5, ml: 0.5 })
    const d1 = effect(p, at, 'lesion', 'day1'),
      m3 = effect(p, at, 'lesion', 'month3')
    assert.ok(d1.paresthesia >= m3.paresthesia && d1.weakness >= m3.weakness && d1.unsteady >= m3.unsteady)
    assert.equal(d1.tremor, m3.tremor)
  }
  assert.equal(severity(0), 'none')
  assert.equal(severity(0.5), 'moderate')
})

test('a planned-target lesion without correcting the shift sometimes misses', () => {
  let misses = 0
  for (let seed = 1; seed <= 200; seed++) {
    const p = fusPatient(seed)
    if (effect(p, landing(p, { ap: 0, ml: 0 }), 'lesion', 'month3').tremor > 0.3) misses++
  }
  assert.ok(misses > 10, `misses ${misses}`)
})
