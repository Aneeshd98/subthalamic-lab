/**
 * Short progress codes, such as VL-1K7M-Q3: a learner can write one down or screenshot it, then type
 * it back in where the browser has forgotten their progress (private windows, cleared storage, or
 * browsers run in a remote isolation container that is thrown away after each session). Typing a
 * code needs no download, upload or clipboard, which isolation services often block.
 *
 * A code holds a version, one bit per lesson and practical, and a check character. The bit order is
 * the course order for that version: when lessons are added or reordered, add a new version with its
 * own list and keep the old ones so that old codes still restore.
 */

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // Crockford base 32: no I, L, O or U

export interface CodeFormat {
  /** Shown before the code, e.g. 'VL'. */
  prefix: string
  /** Version character written into new codes. */
  version: string
  /** Ids in bit order, per version. */
  orders: Record<string, string[]>
}

// Odd weights are invertible mod 32, so any single mistyped character changes the check.
const check = (values: number[]) => values.reduce((s, v, i) => s + v * (2 * i + 1), 0) % 32

/** The code for a set of finished ids (lessons done and practicals passed). */
export function encode(f: CodeFormat, finished: string[]): string {
  const order = f.orders[f.version]
  const values = [ALPHABET.indexOf(f.version)]
  for (let i = 0; i < order.length; i += 5) {
    let v = 0
    for (let b = 0; b < 5; b++) if (finished.includes(order[i + b])) v |= 1 << b
    values.push(v)
  }
  values.push(check(values))
  const chars = values.map((v) => ALPHABET[v]).join('')
  return f.prefix + '-' + (chars.match(/.{1,4}/g) ?? []).join('-')
}

/** The ids a code stands for, or an error message. Forgiving about case, spaces, dashes and look-alike letters. */
export function decode(f: CodeFormat, text: string): { ids: string[] } | { error: string } {
  let s = text.toUpperCase().replace(/[^0-9A-Z]/g, '')
  if (s.startsWith(f.prefix)) s = s.slice(f.prefix.length)
  s = s.replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V')
  if (!s) return { error: 'Type your progress code first.' }
  const values = [...s].map((c) => ALPHABET.indexOf(c))
  if (values.some((v) => v < 0)) return { error: 'That code has a character that is not used in progress codes.' }
  const order = f.orders[s[0]]
  if (!order) return { error: 'That is not a progress code for this lab.' }
  if (values.length !== 2 + Math.ceil(order.length / 5)) return { error: 'That code is the wrong length. Check for a missing or extra character.' }
  const body = values.slice(0, -1)
  if (check(body) !== values[values.length - 1]) return { error: 'That code does not check out. One of the characters is probably mistyped.' }
  const ids: string[] = []
  order.forEach((id, i) => {
    if (body[1 + Math.floor(i / 5)] & (1 << i % 5)) ids.push(id)
  })
  return { ids }
}
