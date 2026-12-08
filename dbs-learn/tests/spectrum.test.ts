import test from 'node:test'
import assert from 'node:assert/strict'
import { stimAlias } from '../src/dsp/spectrum'

test('130 Hz stimulation lands at 120 Hz and leaves half-frequency gamma alone', () => {
  assert.equal(stimAlias(120, 130), true)
  assert.equal(stimAlias(65, 130, 12), false)
})

test('60 and 180 Hz stimulation land where sampling at 250 Hz folds them', () => {
  assert.equal(stimAlias(60, 60), true)
  assert.equal(stimAlias(70, 180), true)
  assert.equal(stimAlias(110, 180), true)
})

test('the beta band is reached only through harmonics a saturated channel adds', () => {
  assert.equal(stimAlias(30, 180), false)
  assert.equal(stimAlias(30, 180, 12), true)
  assert.equal(stimAlias(30, 60, 12), true)
  assert.equal(stimAlias(20, 130, 12), true)
  assert.equal(stimAlias(25, 130, 12), false)
})
