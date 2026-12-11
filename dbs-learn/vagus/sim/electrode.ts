/**
 * The stimulating cuff: three ring contacts around the nerve, 2.5 mm apart.
 * +z points toward the brain (cephalad); −z toward the chest and organs (caudal).
 */
import type { Contact } from './field'

export const CONTACT_Z = { brain: 0.25, middle: 0, organs: -0.25 } as const
export type ContactName = keyof typeof CONTACT_Z

export type Config = 'monopolar' | 'bipolar-cathode-brain' | 'bipolar-cathode-organs' | 'tripolar'

export const CONFIGS: Record<Config, { label: string; detail: string }> = {
  monopolar: { label: 'Monopolar', detail: 'Middle contact is the cathode; current returns to a distant electrode.' },
  'bipolar-cathode-brain': { label: 'Bipolar, cathode toward the brain', detail: 'Cathode on the brain side, anode on the organ side.' },
  'bipolar-cathode-organs': { label: 'Bipolar, cathode toward the organs', detail: 'Cathode on the organ side, anode on the brain side.' },
  tripolar: { label: 'Tripolar', detail: 'Middle cathode between two anodes that share the return current.' },
}

/** Contact weights: positive = cathode (for the cathodic stimulus), negative = anode. Shares sum to the return. */
export function contacts(config: Config): Contact[] {
  const z = CONTACT_Z
  switch (config) {
    case 'monopolar':
      return [{ z: z.middle, weight: 1 }]
    case 'bipolar-cathode-brain':
      return [
        { z: z.brain, weight: 1 },
        { z: z.organs, weight: -1 },
      ]
    case 'bipolar-cathode-organs':
      return [
        { z: z.organs, weight: 1 },
        { z: z.brain, weight: -1 },
      ]
    case 'tripolar':
      return [
        { z: z.middle, weight: 1 },
        { z: z.brain, weight: -0.5 },
        { z: z.organs, weight: -0.5 },
      ]
  }
}
