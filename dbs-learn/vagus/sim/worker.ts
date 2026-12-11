/// <reference lib="webworker" />
/**
 * Simulates grid points for the population table off the main thread. Several of these run at once;
 * each gets a slice of the grid and answers with one message per point, so the page can show progress.
 */
import { respond, type Job } from './population'
import type { Config } from './electrode'
import type { Waveform } from './waveform'

export interface Request {
  id: number
  jobs: { index: number; job: Job }[]
  cuffRadius: number
  config: Config
  waveform: Waveform
}
export interface Reply {
  id: number
  index: number
  response: ReturnType<typeof respond>
}

self.onmessage = (e: MessageEvent<Request>) => {
  const { id, jobs, cuffRadius, config, waveform } = e.data
  for (const { index, job } of jobs) {
    const response = respond(job.kind, job.diameter, job.x, cuffRadius, config, waveform)
    ;(self as unknown as Worker).postMessage({ id, index, response } satisfies Reply)
  }
}
