import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lessons, modules } from '../vagus/course/content'
import { markerThreshold, practicals, type GradeContext } from '../vagus/course/practicals'
import { DEFAULTS, waveformOf, type Settings } from '../vagus/app/settings'
import type { Config } from '../vagus/sim/electrode'
import { makeNerve } from '../vagus/sim/nerve'
import { buildTable, fiberResponse, type Response } from '../vagus/sim/population'
import type { Waveform } from '../vagus/sim/waveform'

const cache = new Map<string, Response[]>()
const responses = (seed: number, config: Config, w: Waveform) => {
  const key = JSON.stringify([seed, config, w])
  if (!cache.has(key)) {
    const nerve = makeNerve(seed)
    const t = buildTable(nerve, config, w)
    cache.set(key, nerve.fibers.map((f) => fiberResponse(t, f)))
  }
  return cache.get(key)!
}
const context = (id: keyof typeof practicals, change: Partial<Settings> = {}, values: Record<string, number> = {}): GradeContext => {
  const settings = { ...DEFAULTS, ...practicals[id].preset, ...change }
  const nerve = makeNerve(settings.seed)
  return { nerve, settings, responses: responses(settings.seed, settings.config, waveformOf(settings)), values, table: async (c, w) => responses(settings.seed, c, w) }
}

test('the course has five modules, fourteen lessons, and well-formed checkpoints', () => {
  assert.equal(modules.length, 5)
  assert.equal(lessons.length, 14)
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length)
  for (const l of lessons) {
    assert.ok(l.correct >= 0 && l.correct < l.options.length, l.id)
    assert.equal(l.why.length, l.options.length, l.id)
    assert.equal(l.why[l.correct], '', `${l.id}: the right answer has no "why wrong"`)
    l.why.forEach((w, i) => i !== l.correct && assert.ok(w.length > 0, `${l.id}: option ${i} explains itself`))
    if (l.predict) assert.ok(l.predict.answer < l.predict.options.length, l.id)
    for (const s of l.sources) assert.match(s.url, /^https:\/\/doi\.org\/10\./)
  }
  for (const m of modules) assert.ok(m.id in practicals, `${m.id} has a practical`)
})

test('practical "Read a mixed nerve" fails at its start and passes with A and B but no C', async () => {
  assert.equal((await practicals.fibers.grade(context('fibers'))).pass, false)
  const r = await practicals.fibers.grade(context('fibers', { amplitude: 5000 }))
  assert.ok(r.pass, r.message)
})

test('practical strength–duration pair: true thresholds pass, a wild guess fails', async () => {
  const c = context('recruitment')
  const t1 = markerThreshold(c.nerve, await c.table('monopolar', { shape: 'rect', width: 0.1 }), 'emg')
  const t5 = markerThreshold(c.nerve, await c.table('monopolar', { shape: 'rect', width: 0.5 }), 'emg')
  assert.ok(t5 < t1 * 0.85, `the longer pulse needs clearly less current (${t1} → ${t5} µA)`)
  assert.ok((await practicals.recruitment.grade(context('recruitment', {}, { short: (t1 * 1.1) / 1000, long: (t5 * 0.9) / 1000 }))).pass)
  assert.equal((await practicals.recruitment.grade(context('recruitment', {}, { short: 5, long: 5 }))).pass, false)
})

test('practical unknown subject: thresholds in order A < B < C, and true values pass', async () => {
  const c = context('reading')
  const r = await c.table('monopolar', { shape: 'rect', width: 0.5 })
  const [emg, hr, breath] = (['emg', 'hr', 'breath'] as const).map((k) => markerThreshold(c.nerve, r, k))
  assert.ok(emg < hr && hr < breath && Number.isFinite(breath), `${emg} < ${hr} < ${breath}`)
  assert.ok((await practicals.reading.grade(context('reading', {}, { emg: emg / 1000, hr: hr / 1000, breath: breath / 1000 }))).pass)
  assert.equal((await practicals.reading.grade(context('reading', {}, { emg: emg / 1000, hr: hr / 1000, breath: emg / 1000 }))).pass, false)
})

test('practical prepulse: +300 µA raises the EMG threshold; +400 µA fires by itself', async () => {
  assert.equal((await practicals.prepulse.grade(context('prepulse'))).pass, false)
  const ok = await practicals.prepulse.grade(context('prepulse', { shape: 'prepulse', width: 0.25, preAmp: 300, preWidth: 0.5 }))
  assert.ok(ok.pass, ok.message)
  const fires = await practicals.prepulse.grade(context('prepulse', { shape: 'prepulse', width: 0.25, preAmp: 400, preWidth: 0.5 }))
  assert.equal(fires.pass, false)
  assert.match(fires.message, /by itself/)
})

test('practical heart without the larynx: monopolar fails, tripolar slow fall at about 6 mA passes', async () => {
  assert.equal((await practicals.block.grade(context('block'))).pass, false)
  for (const amplitude of [2000, 6000, 20000]) assert.equal((await practicals.block.grade(context('block', { amplitude }))).pass, false, `monopolar ${amplitude}`)
  const r = await practicals.block.grade(context('block', { config: 'tripolar', shape: 'quasiTrap', width: 0.25, decay: 0.3, amplitude: 6000 }))
  assert.ok(r.pass, r.message)
})
