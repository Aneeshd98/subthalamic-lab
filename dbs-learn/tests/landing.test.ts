import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize } from '../home/progress'

const info = { modules: 2, lessons: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }] }

test('the landing page counts done lessons and points at the first one not done', () => {
  assert.deepEqual(summarize(['a', 'c', 'gone'], info), { count: 2, total: 3, next: { id: 'b', title: 'B' } })
  assert.equal(summarize(['a', 'b', 'c'], info).next, undefined)
})

test('missing or malformed progress counts as none', () => {
  for (const v of [null, 'a', 7, { a: 1 }, [1, 2]]) assert.equal(summarize(v, info).count, 0)
})
