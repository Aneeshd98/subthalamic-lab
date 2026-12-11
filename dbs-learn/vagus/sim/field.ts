/**
 * The cuff's electric field. Each contact is a band of finite width, modelled as rings of point
 * sources spaced around the nerve and across the band, in a homogeneous, anisotropic medium that conducts better along the nerve than across it, as
 * endoneurium does. Units: distances in cm, current in µA, conductivity in mS/cm, potential in mV.
 */
export interface Contact {
  /** Position along the nerve, cm (positive = toward the brain). */
  z: number
  /** Share of the stimulus current. Cathodic stimulus × positive weight = cathode. */
  weight: number
}

export interface Medium {
  /** Conductivity along the nerve, mS/cm. */
  sigmaL: number
  /** Conductivity across the nerve, mS/cm. */
  sigmaT: number
}

export const MEDIUM: Medium = { sigmaL: 5.7, sigmaT: 0.83 }
// Points around each ring: dense enough that a fiber just inside the cuff sees a smooth ring, not
// separate points (spacing ≈ 0.2 mm at a 1.6 mm cuff radius).
const RING_POINTS = 48
/** Contact band width, cm, and the rings it is split into. */
export const CONTACT_WIDTH = 0.1
const BAND_RINGS = 5

/** Potential per µA of contact current at a point (x, y, z), in mV/µA (kΩ). */
export function ringPotential(contactZ: number, cuffRadius: number, x: number, y: number, z: number, m: Medium = MEDIUM): number {
  let v = 0
  const k = 1 / (4 * Math.PI * Math.sqrt(m.sigmaT * m.sigmaT * m.sigmaL) * RING_POINTS * BAND_RINGS)
  for (let b = 0; b < BAND_RINGS; b++) {
    const dz = z - (contactZ + CONTACT_WIDTH * ((b + 0.5) / BAND_RINGS - 0.5))
    const dz2 = (dz * dz) / m.sigmaL
    for (let i = 0; i < RING_POINTS; i++) {
      const a = (2 * Math.PI * i) / RING_POINTS
      const dx = x - cuffRadius * Math.cos(a)
      const dy = y - cuffRadius * Math.sin(a)
      v += k / Math.sqrt((dx * dx + dy * dy) / m.sigmaT + dz2)
    }
  }
  return v
}

/** Potential profile along a fiber at (x, y) for unit stimulus, at positions zs (cm). */
export function profile(contacts: Contact[], cuffRadius: number, x: number, y: number, zs: Float64Array, m: Medium = MEDIUM): Float64Array {
  const out = new Float64Array(zs.length)
  for (const c of contacts) {
    if (!c.weight) continue
    for (let i = 0; i < zs.length; i++) out[i] += c.weight * ringPotential(c.z, cuffRadius, x, y, zs[i], m)
  }
  return out
}
