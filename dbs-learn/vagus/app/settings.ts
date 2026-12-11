/** The Free lab's settings, kept between visits. */
import type { Config } from '../sim/electrode'
import type { Shape, Waveform } from '../sim/waveform'

export interface Settings {
  seed: number
  config: Config
  shape: Shape
  /** Main pulse width (the plateau, for a slow fall), ms. */
  width: number
  /** Slow fall's time constant, ms. */
  decay: number
  /** Prepulse current, µA (positive = depolarising), and its duration, ms. */
  preAmp: number
  preWidth: number
  /** Main pulse amplitude, µA. */
  amplitude: number
  sweeps: number
}

export const DEFAULTS: Settings = { seed: 1, config: 'monopolar', shape: 'rect', width: 0.25, decay: 0.3, preAmp: 300, preWidth: 0.5, amplitude: 800, sweeps: 16 }

export const MIN_AMP = 50
export const MAX_AMP = 25000
export const WIDTHS = [0.05, 0.1, 0.25, 0.5, 1]
export const DECAYS = [0.15, 0.3, 0.6]
export const PRE_AMPS = [-300, 100, 200, 300, 400]
export const PRE_WIDTHS = [0.25, 0.5, 1]
export const SWEEPS = [1, 16, 64]

/** Only the fields a shape uses, so equal waveforms share a cached table. */
export function waveformOf(s: Settings): Waveform {
  if (s.shape === 'quasiTrap') return { shape: 'quasiTrap', width: s.width, decay: s.decay }
  if (s.shape === 'prepulse') return { shape: 'prepulse', width: s.width, preAmp: s.preAmp, preWidth: s.preWidth }
  return { shape: 'rect', width: s.width }
}

export const FREE_KEY = 'vagus-lab.free'
/** Saved settings under `key`, over `base` (the defaults, plus a lesson's starting point). */
export function loadSettings(key: string = FREE_KEY, base: Partial<Settings> = {}): Settings {
  const start = { ...DEFAULTS, ...base }
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (raw && typeof raw === 'object') return { ...start, ...raw }
  } catch {
    /* fall through to the starting point */
  }
  return start
}
export function saveSettings(s: Settings, key: string = FREE_KEY) {
  try {
    localStorage.setItem(key, JSON.stringify(s))
  } catch {
    /* private mode: settings just won't persist */
  }
}

/** mA with sensible precision, from µA. */
export const fmtMa = (ua: number) => {
  const ma = ua / 1000
  return (ma < 1 ? ma.toFixed(2) : ma < 10 ? ma.toFixed(1) : ma.toFixed(0)) + ' mA'
}
