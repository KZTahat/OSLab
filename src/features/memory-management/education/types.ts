import type { AlgorithmId } from '../core/models/PolicySnapshot'
import type { SimulationConfiguration } from '../core/engine/SimulationState'
import type { ReferenceId } from './references'

export interface StudyPoint {
  readonly term: string
  readonly text: string
}

export interface PracticalExample<Id extends AlgorithmId = AlgorithmId> {
  readonly id: string
  readonly title: string
  readonly observation: string
  readonly configuration: SimulationConfiguration & {
    readonly algorithm: Id
    readonly mode: 'sequence'
  }
  readonly expected: {
    readonly hits: number
    readonly faults: number
    readonly victims: readonly number[]
    readonly writeBacks: number
    readonly frames: readonly number[]
  }
}

export interface AlgorithmEducation<Id extends AlgorithmId = AlgorithmId> {
  readonly overview: string
  readonly steps: readonly StudyPoint[]
  readonly replacement: string
  readonly structure: string
  readonly complexity: readonly StudyPoint[]
  readonly advantages: readonly string[]
  readonly disadvantages: readonly string[]
  readonly characteristics: readonly StudyPoint[]
  readonly examples: readonly PracticalExample<Id>[]
  readonly references: readonly ReferenceId[]
}

export type EducationRegistry = { readonly [Id in AlgorithmId]: AlgorithmEducation<Id> }
