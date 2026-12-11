import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decode, encode } from '../src/app/progressCode'
import { CODE_FORMAT as SL } from '../src/app/progress'
import { CODE_FORMAT as VL } from '../vagus/app/progress'
import * as dbs from '../src/course/content'
import * as vagus from '../vagus/course/content'

const ids = (c: { lessons: { id: string }[]; modules: { id: string }[] }) => [...c.lessons.map((l) => 'l:' + l.id), ...c.modules.map((m) => 'p:' + m.id)]

test('the newest code version lists exactly the current lessons and practicals, in order', () => {
  // If this fails, the course changed: add a new version to CODE_FORMAT and keep the old one.
  assert.deepEqual(SL.orders[SL.version], ids(dbs))
  assert.deepEqual(VL.orders[VL.version], ids(vagus))
})

test('progress codes round-trip for empty, partial and full progress', () => {
  for (const f of [SL, VL]) {
    const all = f.orders[f.version]
    for (const finished of [[], all.filter((_, i) => i % 3 === 0), all.slice(0, 7), all]) {
      const code = encode(f, finished)
      assert.match(code, new RegExp(`^${f.prefix}-[0-9A-Z]{1,4}(-[0-9A-Z]{1,4})*$`))
      const r = decode(f, code)
      assert.ok('ids' in r, code)
      assert.deepEqual([...r.ids].sort(), [...finished].sort())
    }
  }
  assert.equal(encode(VL, []).length, 'VL-'.length + 6 + 1)
})

test('codes forgive case, spaces, a missing prefix and look-alike letters', () => {
  const finished = VL.orders['1'].slice(0, 5)
  const code = encode(VL, finished)
  const loose = code.slice(3).toLowerCase().replace(/-/g, ' ').replace(/0/g, 'o').replace(/1/g, 'l')
  const r = decode(VL, loose)
  assert.ok('ids' in r, loose)
  assert.deepEqual(r.ids, finished)
})

test('a mistyped, truncated or foreign code is refused, not misread', () => {
  const code = encode(SL, SL.orders['1'].slice(0, 10))
  const chars = code.replace(/-/g, '')
  let caught = 0,
    tried = 0
  for (let i = 3; i < chars.length; i++)
    for (const c of '0123456789ABCDEFGHJKMNPQRSTVWXYZ') {
      if (c === chars[i]) continue
      tried++
      if ('error' in decode(SL, chars.slice(0, i) + c + chars.slice(i + 1))) caught++
    }
  assert.equal(caught, tried, 'every single-character typo is caught')
  assert.ok('error' in decode(SL, code.slice(0, -2)))
  assert.ok('error' in decode(SL, encode(VL, [])))
  assert.ok('error' in decode(VL, ''))
})
