import test from 'node:test'
import assert from 'node:assert/strict'
import { carryHash, parseCarry } from '../src/app/carry'
import { APP, VERSION, validate, type ProgressFile } from '../src/app/progress'

const file: ProgressFile = {
  app: APP,
  version: VERSION,
  exported: '2026-12-11T00:00:00.000Z',
  progress: { done: ['lead-anatomy'], passed: ['sensing'], predictions: { 'stim-beta': 1 }, assessment: { attempt: 0, results: [] }, seed: 12 },
}

test('carried progress survives the trip and still validates', () => {
  const c = parseCarry(carryHash(file, '#/lesson/lead-anatomy'))
  assert.ok(c)
  assert.equal(c.to, '#/lesson/lead-anatomy')
  const v = validate(c.file, true)
  assert.ok('progress' in v)
  assert.deepEqual(v.progress.done, ['lead-anatomy'])
  assert.deepEqual(v.progress.passed, ['sensing'])
  assert.equal(v.progress.seed, 12)
})

// legacy-redirect/404.html encodes in the browser with btoa and the same character swaps.
test('the old page’s encoding is read the same way', () => {
  const b64 = btoa(JSON.stringify(file)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const c = parseCarry(`#carry=${b64}&to=${encodeURIComponent('#/practical/sensing')}`)
  assert.ok(c)
  assert.deepEqual(c.file, file)
  assert.equal(c.to, '#/practical/sensing')
})

test('an ordinary route is not a carry, and a bad route or payload is made safe', () => {
  assert.equal(parseCarry('#/lesson/lead-anatomy'), null)
  assert.equal(parseCarry(''), null)
  const odd = parseCarry(`#carry=@@@&to=${encodeURIComponent('javascript:alert(1)')}`)
  assert.ok(odd)
  assert.equal(odd.file, null)
  assert.equal(odd.to, '#/')
  assert.equal(parseCarry('#carry=e30')?.to, '#/')
})
