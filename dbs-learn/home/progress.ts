/**
 * Where a learner stands in a lab, read from the progress the lab keeps in this browser.
 * The landing page and the labs share one site, so they share local storage.
 */
export interface LabInfo {
  modules: number
  lessons: { id: string; title: string }[]
}

export interface LabProgress {
  count: number
  total: number
  next: { id: string; title: string } | undefined
}

export function summarize(done: unknown, info: LabInfo): LabProgress {
  const ids = new Set(Array.isArray(done) ? done.filter((x): x is string => typeof x === 'string') : [])
  return {
    count: info.lessons.filter((l) => ids.has(l.id)).length,
    total: info.lessons.length,
    next: info.lessons.find((l) => !ids.has(l.id)),
  }
}

export function readDone(key = 'dbs-learn.done'): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
