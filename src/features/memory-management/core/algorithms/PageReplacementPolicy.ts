import type { MemoryFrame, PageReference, ResidentPage } from '../models/Page'
import type { PageAccessResult } from '../models/PageAccessResult'
import type { AlgorithmId, NodeSnapshot, PolicyMetadata, PolicySnapshot } from '../models/PolicySnapshot'

export interface AccessContext {
  /** Complete suffix AFTER this access; [] explicitly means no future accesses. */
  readonly futureReferences: readonly PageReference[]
}

export interface PageReplacementPolicy {
  readonly id: AlgorithmId
  readonly displayName: string
  readonly capacity: number

  access(reference: PageReference, context?: AccessContext): PageAccessResult

  reset(): void

  getResidentPages(): readonly Readonly<ResidentPage>[]

  getFrames(): readonly MemoryFrame[]

  getOrdering(): readonly NodeSnapshot[]

  getMetadata(): PolicyMetadata

  snapshot(): PolicySnapshot
}
