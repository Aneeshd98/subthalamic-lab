/**
 * Stimulus waveforms, as current per unit amplitude over time (t in ms).
 * Cathodic current is negative: it depolarises the fibers under the contact that carries it.
 * The waveform scales every contact's share of the current; the electrode decides the shares.
 */
export type Shape = 'rect' | 'quasiTrap' | 'prepulse'

export interface Waveform {
  shape: Shape
  /** Main (cathodic) phase duration, ms. For quasiTrap, the plateau. */
  width: number
  /** quasiTrap: time constant of the exponential fall at the end of the plateau, ms. */
  decay?: number
  /**
   * prepulse: the prepulse's own current, µA, fixed while the main pulse's amplitude is varied (as in
   * Grill & Mortimer's experiments). Positive = cathodic like the main pulse (depolarising);
   * negative = anodic (hyperpolarising).
   */
  preAmp?: number
  /** prepulse: duration, ms. */
  preWidth?: number
}

/** Time the waveform needs before the response can be judged, ms. */
export function duration(w: Waveform): number {
  if (w.shape === 'prepulse') return (w.preWidth ?? 0) + w.width
  if (w.shape === 'quasiTrap') return w.width + 5 * (w.decay ?? 0.3)
  return w.width
}

/**
 * The cathodic phase only. Real stimulators follow it with a charge-balancing phase; that phase is
 * long and weak here (passive recharge), so it is left out of the excitation model.
 */
export function waveformAt(w: Waveform, t: number): number {
  return currentAt(w, t, 1)
}

/** Stimulus current, µA, at time t for a main-pulse amplitude in µA. */
export function currentAt(w: Waveform, t: number, amplitude: number): number {
  if (t < 0) return 0
  if (w.shape === 'rect') return t < w.width ? -amplitude : 0
  if (w.shape === 'quasiTrap') {
    if (t < w.width) return -amplitude
    return -amplitude * Math.exp(-(t - w.width) / (w.decay ?? 0.3))
  }
  const pw = w.preWidth ?? 0
  if (t < pw) return -(w.preAmp ?? 0)
  return t < pw + w.width ? -amplitude : 0
}
