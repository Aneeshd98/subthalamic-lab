/** Course progress, kept in this browser's local storage. */
import { useState } from 'react'

const PREFIX = 'vagus-lab.'

export function load<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null')
    return v ?? fallback
  } catch {
    return fallback
  }
}
export function store(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Private browsing or a full store: progress simply is not kept.
  }
}

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** A list of ids (lessons done, practicals passed) that persists. */
export function useIdList(key: 'done' | 'passed') {
  const [list, setList] = useState<string[]>(() => strings(load<unknown>(key, [])))
  const add = (id: string) =>
    setList((l) => {
      if (l.includes(id)) return l
      const next = [...l, id]
      store(key, next)
      return next
    })
  return [list, add] as const
}
