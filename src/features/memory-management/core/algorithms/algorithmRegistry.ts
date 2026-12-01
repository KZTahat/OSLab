import type { AlgorithmId } from '../models/PolicySnapshot'
import { Clock } from './Clock'
import { FIFO } from './FIFO'
import { LFU } from './LFU'
import { LRU } from './LRU'
import { MFU } from './MFU'
import { NRU } from './NRU'
import type { NruConfiguration } from './NRU'
import { Optimal } from './Optimal'
import type { PageReplacementPolicy } from './PageReplacementPolicy'
import { SecondChance } from './SecondChance'

interface AlgorithmDescriptor {
  readonly id: AlgorithmId
  readonly shortName: string
  readonly displayName: string
  readonly structure: 'singly' | 'doubly' | 'circular'
  readonly requiresFutureReferences: boolean
  readonly configuration: 'none' | 'nru-reset-interval'
  readonly create: (capacity: number) => PageReplacementPolicy
}

export const algorithmRegistry: readonly AlgorithmDescriptor[] = Object.freeze([
  {
    id: 'fifo', shortName: 'FIFO', displayName: 'First In, First Out',
    structure: 'singly', requiresFutureReferences: false,
    configuration: 'none',
    create: (capacity: number) => new FIFO(capacity),
  },
  {
    id: 'lru', shortName: 'LRU', displayName: 'Least Recently Used',
    structure: 'doubly', requiresFutureReferences: false,
    configuration: 'none',
    create: (capacity: number) => new LRU(capacity),
  },
  {
    id: 'lfu', shortName: 'LFU', displayName: 'Least Frequently Used',
    structure: 'singly', requiresFutureReferences: false,
    configuration: 'none',
    create: (capacity: number) => new LFU(capacity),
  },
  {
    id: 'mfu', shortName: 'MFU', displayName: 'Most Frequently Used',
    structure: 'singly', requiresFutureReferences: false,
    configuration: 'none',
    create: (capacity: number) => new MFU(capacity),
  },
  {
    id: 'optimal', shortName: 'OPT', displayName: 'Optimal Page Replacement',
    structure: 'singly', requiresFutureReferences: true,
    configuration: 'none',
    create: (capacity: number) => new Optimal(capacity),
  },
  {
    id: 'second-chance', shortName: 'Second Chance', displayName: 'Second Chance',
    structure: 'singly', requiresFutureReferences: false,
    configuration: 'none',
    create: (capacity: number) => new SecondChance(capacity),
  },
  {
    id: 'clock', shortName: 'Clock', displayName: 'Clock Page Replacement',
    structure: 'circular', requiresFutureReferences: false,
    configuration: 'none',
    create: (capacity: number) => new Clock(capacity),
  },
  {
    id: 'nru', shortName: 'NRU', displayName: 'Not Recently Used',
    structure: 'singly', requiresFutureReferences: false,
    configuration: 'nru-reset-interval',
    create: (capacity: number) => new NRU(capacity),
  },
] satisfies AlgorithmDescriptor[])

export type PolicyConfiguration =
  | {
      readonly algorithm: Exclude<AlgorithmId, 'nru'>
      readonly capacity: number
    }
  | {
      readonly algorithm: 'nru'
      readonly capacity: number
      readonly options?: NruConfiguration
    }

export function createPolicy(configuration: PolicyConfiguration): PageReplacementPolicy {
  if (configuration === null || typeof configuration !== 'object' || Array.isArray(configuration)) {
    throw new TypeError('Policy configuration must be an object')
  }

  if (Object.keys(configuration).some((key) => !['algorithm', 'capacity', 'options'].includes(key))) {
    throw new TypeError('Unknown policy configuration option')
  }

  if (configuration.algorithm === 'nru') {
    return new NRU(configuration.capacity, configuration.options)
  }

  if ('options' in configuration) {
    throw new TypeError('Only NRU accepts policy configuration options')
  }

  const descriptor = algorithmRegistry.find((entry) => entry.id === configuration.algorithm)

  if (descriptor === undefined) {
    throw new TypeError('Unknown page replacement algorithm')
  }

  return descriptor.create(configuration.capacity)
}
