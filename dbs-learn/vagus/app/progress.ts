/** Course progress, kept in this browser's local storage. */
import { useState } from 'react'
import type { CodeFormat } from '../../src/app/progressCode'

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

/** Progress codes for Vagus Lab (see src/app/progressCode.ts). Version 1's order is frozen: add a version for new lessons. */
export const CODE_FORMAT: CodeFormat = {
  prefix: 'VL',
  version: '1',
  orders: {
    '1': [
      'l:mixed-nerve', 'l:conduction', 'l:direction', 'l:inverse-recruitment', 'l:strength-duration', 'l:distance', 'l:ecap', 'l:markers', 'l:unknown-subject', 'l:depolarizing-prepulse', 'l:prepulse-limits', 'l:anodal-block', 'l:one-way', 'l:selective-b',
      'p:fibers', 'p:recruitment', 'p:reading', 'p:prepulse', 'p:block',
    ],
  },
}
