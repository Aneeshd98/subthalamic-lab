/**
 * Runs the population tables in a pool of workers and keeps the finished ones, so going back to a
 * setting is instant. Amplitude never needs a new table: a table holds each fiber's firing intervals
 * over the whole range, and recruitment at any amplitude is read from those.
 */
import { useEffect, useState } from 'react'
import type { Config } from '../sim/electrode'
import type { Nerve } from '../sim/nerve'
import { assembleTable, fiberResponse, gridJobs, tableKey, type Response, type Table } from '../sim/population'
import type { Waveform } from '../sim/waveform'
import type { Reply, Request } from '../sim/worker'

const CORES = Math.max(1, Math.min(4, (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2))

/** A set of simulation workers. The lab and the practical graders each have their own, so one never cancels the other. */
class Pool {
  private workers: Worker[] | null = null
  constructor(private size: number) {}
  get(): Worker[] {
    return (this.workers ??= Array.from({ length: this.size }, () => new Worker(new URL('../sim/worker.ts', import.meta.url), { type: 'module' })))
  }
  /** Stops a build that is no longer wanted: the workers are busy with it, so start fresh ones. */
  reset() {
    this.workers?.forEach((w) => w.terminate())
    this.workers = null
  }
}
const labPool = new Pool(CORES)
const gradePool = new Pool(Math.max(1, CORES - 1))

const cache = new Map<string, Table>()
const CACHE_MAX = 24
let nextId = 1

export interface Build {
  /** Each sampled fiber's response, in nerve.fibers order, once the table is ready. */
  responses: Response[] | null
  /** 0–1 while a table is being built. */
  progress: number
}

/** Builds (or fetches) the table for a setting, reporting progress. A cancelled build never resolves. */
function build(pool: Pool, nerve: Nerve, config: Config, waveform: Waveform, onProgress: (p: number) => void, signal: { cancelled: boolean }): Promise<Table | null> {
  const key = tableKey(nerve, config, waveform)
  const hit = cache.get(key)
  if (hit) return Promise.resolve(hit)
  const jobs = gridJobs(nerve)
  // Interleave the slices so slow (large-current, small-fiber) points spread across workers.
  const slices: Request['jobs'][] = pool.get().map(() => [])
  jobs.forEach((job, index) => slices[index % slices.length].push({ index, job }))
  const id = nextId++
  const out: Response[] = new Array(jobs.length)
  let done = 0
  return new Promise((resolve) => {
    const ws = pool.get()
    const finish = (v: Table) => {
      ws.forEach((w) => w.removeEventListener('message', onMessage))
      resolve(v)
    }
    const onMessage = (e: MessageEvent<Reply>) => {
      if (e.data.id !== id || signal.cancelled) return
      out[e.data.index] = e.data.response
      onProgress(++done / jobs.length)
      if (done === jobs.length) {
        const table = assembleTable(nerve, config, waveform, out)
        cache.set(key, table)
        if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!)
        finish(table)
      }
    }
    ws.forEach((w, i) => {
      w.addEventListener('message', onMessage)
      w.postMessage({ id, jobs: slices[i], cuffRadius: nerve.cuffRadius, config, waveform } satisfies Request)
    })
  })
}

/**
 * Fiber responses for the current subject and setting. While a new table builds, the previous
 * responses stay on screen (marked stale by `progress < 1`), so the page never goes blank.
 */
export function useResponses(nerve: Nerve, config: Config, waveform: Waveform): Build {
  const [state, setState] = useState<Build>({ responses: null, progress: 0 })
  const key = tableKey(nerve, config, waveform)
  useEffect(() => {
    const signal = { cancelled: false }
    const hit = cache.get(key)
    if (hit) {
      setState({ responses: nerve.fibers.map((f) => fiberResponse(hit, f)), progress: 1 })
      return
    }
    setState((s) => ({ responses: s.responses, progress: 0 }))
    build(labPool, nerve, config, waveform, (p) => !signal.cancelled && setState((s) => ({ ...s, progress: Math.min(0.99, p) })), signal).then((t) => {
      if (t && !signal.cancelled) setState({ responses: nerve.fibers.map((f) => fiberResponse(t, f)), progress: 1 })
    })
    return () => {
      signal.cancelled = true
      if (!cache.has(key)) labPool.reset()
    }
    // The key covers nerve, config and waveform.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}

/** Fiber responses for any setting of a subject, for the practical graders. Uses the cache when it can. */
export async function responsesFor(nerve: Nerve, config: Config, waveform: Waveform): Promise<Response[]> {
  const t = (await build(gradePool, nerve, config, waveform, () => {}, { cancelled: false }))!
  return nerve.fibers.map((f) => fiberResponse(t, f))
}
