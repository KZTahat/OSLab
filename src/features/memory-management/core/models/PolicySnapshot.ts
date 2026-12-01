import type { MemoryFrame, PageId, ResidentPage } from './Page'

export type AlgorithmId = 'fifo' | 'lru' | 'lfu' | 'mfu' | 'optimal' | 'second-chance' | 'clock' | 'nru'

export type NruClass = 0 | 1 | 2 | 3

export interface NodeSnapshot {
  readonly nodeId: number
  readonly pageId: PageId
  readonly frameIndex: number
  readonly nextNodeId: number | null
  /** Undefined for singly linked and circular nodes. */
  readonly previousNodeId?: number | null
}

export type PolicyMetadata =
  | { readonly kind: 'fifo' | 'lru' | 'optimal' | 'second-chance' }
  | {
      readonly kind: 'lfu' | 'mfu'
      readonly extremeFrequency: number | null
    }
  | {
      readonly kind: 'clock'
      readonly handNodeId: number | null
    }
  | {
      readonly kind: 'nru'
      readonly resetInterval: number
      readonly nextResetBefore: number
      readonly classes: readonly {
        readonly pageId: PageId
        readonly class: NruClass
      }[]
    }

export interface PolicySnapshot {
  readonly algorithm: AlgorithmId
  readonly capacity: number
  readonly sequence: number
  readonly frames: readonly MemoryFrame[]
  /** In linked list order. */
  readonly residentPages: readonly Readonly<ResidentPage>[]
  readonly nodes: readonly NodeSnapshot[]
  readonly headNodeId: number | null
  readonly tailNodeId: number | null
  readonly metadata: PolicyMetadata
}
