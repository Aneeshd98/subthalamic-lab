/**
 * Carries a learner's progress to a new address.
 *
 * Browsers keep local storage per site, so when the course moves to a new address, progress
 * saved at the old one stays behind. The page that answered at the old address read that
 * progress and opened the course with it in the URL fragment, which browsers never send to a
 * server: `#carry=<base64url JSON progress file>&to=<route>`. The course imports it once, only
 * into a browser that has no progress here yet, and then puts the route back in the address bar.
 *
 * Links made that way before the old address became a copy of the site still work.
 */
import { applyProgress, validate, type ProgressFile } from './progress'

const KEYS = ['done', 'passed', 'predictions', 'assessment', 'seed']
const ROUTE = /^#\/[\w\-/]*$/

const toBase64Url = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64Url = (s: string) => atob(s.replace(/-/g, '+').replace(/_/g, '/'))

/** The fragment the old address sends; exported so the tests can hold the two sides together. */
export function carryHash(file: ProgressFile, route: string): string {
  return `#carry=${toBase64Url(JSON.stringify(file))}&to=${encodeURIComponent(route)}`
}

/** Reads a carry fragment. The route is kept only if it looks like one of the course's own. */
export function parseCarry(hash: string): { file: unknown; to: string } | null {
  if (!hash.startsWith('#carry=')) return null
  const params = new URLSearchParams(hash.slice(1))
  const to = params.get('to') ?? ''
  let file: unknown = null
  try {
    file = JSON.parse(fromBase64Url(params.get('carry') ?? ''))
  } catch {
    file = null
  }
  return { file, to: ROUTE.test(to) ? to : '#/' }
}

export type CarryResult = 'imported' | 'kept' | 'invalid'

/**
 * Imports carried progress, if the address holds any, before the course first renders.
 * Progress already saved at this address always wins, so following an old link twice is harmless.
 */
export function receiveCarry(): CarryResult | null {
  const carry = parseCarry(window.location.hash)
  if (!carry) return null
  let result: CarryResult = 'invalid'
  try {
    if (KEYS.some((k) => localStorage.getItem('dbs-learn.' + k) !== null)) result = 'kept'
    else {
      const v = validate(carry.file, true)
      if ('progress' in v) {
        applyProgress(v.progress)
        result = 'imported'
      }
    }
  } catch {
    /* Storage is unavailable (private browsing): open the lesson without the progress. */
  }
  window.history.replaceState(null, '', window.location.pathname + window.location.search + carry.to)
  return result
}
