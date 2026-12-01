import type { PageId, ResidentPage, ResolvedPageReference } from './Page'
import type { NodeSnapshot, NruClass } from './PolicySnapshot'

export type ReplacementReason =
  | {
      readonly kind: 'oldest-loaded'
      readonly loadedAt: number
    }
  | {
      readonly kind: 'least-recent'
      readonly lastAccessAt: number
    }
  | {
      readonly kind: 'lowest-frequency' | 'highest-frequency'
      readonly frequency: number
      readonly fifoTieBreak: boolean
    }
  | {
      readonly kind: 'farthest-future'
      readonly nextUse: number | null
      readonly fifoTieBreak: boolean
    }
  | { readonly kind: 'reference-bit-zero' }
  | {
      readonly kind: 'lowest-nru-class'
      readonly class: NruClass
      readonly fifoTieBreak: boolean
    }

export interface ReplacementDecision {
  readonly victim: Readonly<ResidentPage>
  readonly reason: ReplacementReason
}

/** Events are ordered facts, with detached payloads and no presentation settings. */
export type PolicyEvent =
  | {
      readonly type: 'accessed'
      readonly reference: ResolvedPageReference
      readonly sequence: number
    }
  | {
      readonly type: 'hit' | 'fault'
      readonly pageId: PageId
    }
  | {
      readonly type: 'empty-frame'
      readonly frameIndex: number
    }
  | {
      readonly type: 'metadata-updated'
      readonly before: Readonly<ResidentPage>
      readonly after: Readonly<ResidentPage>
    }
  | {
      readonly type: 'node-inserted' | 'node-removed'
      readonly node: NodeSnapshot
    }
  | {
      readonly type: 'node-moved'
      readonly before: NodeSnapshot
      readonly after: NodeSnapshot
    }
  | {
      readonly type: 'node-reused'
      readonly before: NodeSnapshot
      readonly after: NodeSnapshot
    }
  | {
      readonly type: 'frequency-evaluated'
      readonly pageId: PageId
      readonly frequency: number
    }
  | {
      readonly type: 'future-evaluated'
      readonly pageId: PageId
      readonly nextUse: number | null
    }
  | {
      readonly type: 'nru-evaluated'
      readonly pageId: PageId
      readonly class: NruClass
    }
  | {
      readonly type: 'candidate-inspected'
      readonly pageId: PageId
      readonly nodeId: number
      readonly referenced: boolean
    }
  | {
      readonly type: 'reference-cleared'
      readonly pageId: PageId
      readonly cause: 'second-chance' | 'clock' | 'periodic-reset'
    }
  | {
      readonly type: 'second-chance'
      readonly pageId: PageId
      readonly removedNodeId: number
      readonly insertedNodeId: number
    }
  | {
      readonly type: 'hand-advanced'
      readonly before: number | null
      readonly after: number | null
    }
  | {
      readonly type: 'reference-reset'
      readonly beforeSequence: number
    }
  | {
      readonly type: 'victim-selected'
      readonly decision: ReplacementDecision
    }
  | {
      readonly type: 'evicted' | 'loaded' | 'write-back-required'
      readonly page: Readonly<ResidentPage>
    }

interface AccessBase {
  readonly reference: ResolvedPageReference
  readonly sequence: number
  readonly frameIndex: number
  readonly events: readonly PolicyEvent[]
}

export type PageAccessResult = AccessBase & (
  | {
      readonly kind: 'hit'
      readonly replacement: false
      readonly page: Readonly<ResidentPage>
    }
  | {
      readonly kind: 'fault'
      readonly replacement: false
      readonly loaded: Readonly<ResidentPage>
    }
  | {
      readonly kind: 'fault'
      readonly replacement: true
      readonly loaded: Readonly<ResidentPage>
      readonly evicted: Readonly<ResidentPage>
      readonly writeBackRequired: boolean
      readonly decision: ReplacementDecision
    }
)
