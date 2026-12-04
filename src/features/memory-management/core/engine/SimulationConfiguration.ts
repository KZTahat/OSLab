import { createPolicy } from '../algorithms/algorithmRegistry'
import { validateReferences } from './ReferenceStringParser'
import { SimulationError, validatePlaybackInterval } from './SimulationError'
import { freezeData } from './SimulationState'
import type { SimulationConfiguration } from './SimulationState'

/** Prepare everything before the engine commits a new session. */
export function prepareConfiguration(input: SimulationConfiguration) {
  try {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
      throw new TypeError('Simulation configuration must be an object')
    }

    if (Object.keys(input).some((key) => !['algorithm', 'capacity', 'options', 'mode', 'references', 'playbackIntervalMs'].includes(key))) {
      throw new TypeError('Unknown simulation configuration option')
    }

    if (input.mode !== 'sequence' && input.mode !== 'manual') {
      throw new TypeError('Mode must be sequence or manual')
    }

    const algorithm: string = input.algorithm

    if (input.mode === 'manual' && ('references' in input || algorithm === 'optimal')) {
      throw new TypeError('Manual mode cannot contain a sequence or use Optimal')
    }

    if (input.playbackIntervalMs !== undefined) {
      validatePlaybackInterval(input.playbackIntervalMs)
    }

    const references = input.mode === 'sequence' ? validateReferences(input.references) : undefined
    const policy = createPolicy({
      algorithm: input.algorithm,
      capacity: input.capacity,
      ...('options' in input ? { options: input.options } : {}),
    })
    // Copy only validated domain values, never freeze caller-owned arrays/options.
    const copied = input.algorithm === 'nru' && input.options !== undefined
      ? { ...input, options: { ...input.options } }
      : { ...input }
    const configuration: SimulationConfiguration = copied.mode === 'sequence'
      ? { ...copied, references: references ?? [] }
      : copied

    return { configuration: freezeData(configuration), policy, initial: freezeData(policy.snapshot()) }
  } catch (cause) {
    throw new SimulationError('invalid-configuration', cause instanceof Error ? cause.message : 'Invalid configuration', cause)
  }
}
