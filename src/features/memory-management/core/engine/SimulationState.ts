import type { PolicyConfiguration } from '../algorithms/algorithmRegistry'
import type { PageReference } from '../models/Page'
import type { PageAccessResult } from '../models/PageAccessResult'
import type { PolicySnapshot } from '../models/PolicySnapshot'
import type { SimulationStatistics } from './SimulationStatistics'

export type SimulationMode = 'sequence' | 'manual'

export type SimulationConfiguration = (
  | (PolicyConfiguration & { readonly mode: 'sequence'; readonly references: readonly PageReference[] })
  | (PolicyConfiguration & {
      readonly algorithm: Exclude<PolicyConfiguration['algorithm'], 'optimal'>
      readonly mode: 'manual'
      readonly references?: never
    })
) & { readonly playbackIntervalMs?: number }

export type SimulationStatus = 'idle' | 'ready' | 'running' | 'paused' | 'completed' | 'failed'

export interface SimulationStep {
  readonly stepNumber: number
  readonly referenceIndex: number | null
  /** Reference, ordered events, victim and write-back facts are available on result. */
  readonly result: PageAccessResult
  readonly before: PolicySnapshot
  readonly after: PolicySnapshot
  readonly statistics: SimulationStatistics
}

export interface SimulationCapabilities {
  readonly canExecuteNext: boolean
  readonly canRun: boolean
  readonly canPause: boolean
  readonly canResume: boolean
  readonly canReset: boolean
  readonly canPrevious: boolean
  readonly canNextHistory: boolean
  readonly canAcceptManual: boolean
  readonly requiresSequence: boolean
  readonly isReviewingHistory: boolean
  readonly hasCompleted: boolean
}

export interface SimulationSnapshot {
  /** Monotonically increasing within this engine; node IDs are scoped to this session. */
  readonly sessionId: number
  readonly configuration: SimulationConfiguration | null
  readonly status: SimulationStatus
  readonly mode: SimulationMode | null
  readonly disposed: boolean
  /** Next live sequence index; null in manual or unconfigured mode. */
  readonly referencePosition: number | null
  readonly totalReferences: number | null
  readonly liveStepNumber: number
  /** 0 is initial state; 1..N are completed steps. */
  readonly historyPosition: number
  readonly latestStep: SimulationStep | null
  readonly inspectedStep: SimulationStep | null
  /** Policy and statistics represent the inspected history position. */
  readonly policy: PolicySnapshot | null
  readonly statistics: SimulationStatistics
  readonly hasMoreReferences: boolean
  readonly capabilities: SimulationCapabilities
}

/** Only owned, acyclic data enters here. Frozen subtrees can safely be shared. */
export function freezeData<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) {
      freezeData(child)
    }

    Object.freeze(value)
  }

  return value
}
