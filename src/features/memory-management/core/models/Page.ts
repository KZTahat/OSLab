/** A virtual page number; validated at the policy boundary. No process model yet. */
export type PageId = number

export type PageOperation = 'read' | 'write'

export interface PageReference {
  readonly pageId: PageId
  readonly operation?: PageOperation
}

export interface ResolvedPageReference {
  readonly pageId: PageId
  readonly operation: PageOperation
}

/** Logical sequences are one-based and local to the current run. */
export interface ResidentPage {
  pageId: PageId
  frameIndex: number
  loadedAt: number
  lastAccessAt: number
  frequency: number
  referenced: boolean
  modified: boolean
}

export interface MemoryFrame {
  readonly index: number
  readonly page: Readonly<ResidentPage> | null
}

export function validatePositiveInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive safe integer`)
  }
}

export function resolveReference(reference: PageReference): ResolvedPageReference {
  if (reference === null || typeof reference !== 'object') {
    throw new TypeError('Page reference must be an object')
  }

  if (!Number.isSafeInteger(reference.pageId) || reference.pageId < 0) {
    throw new RangeError('Page identifier must be a non-negative safe integer')
  }

  const operation = reference.operation === undefined ? 'read' : reference.operation

  if (operation !== 'read' && operation !== 'write') {
    throw new TypeError('Page operation must be read or write')
  }

  return { pageId: reference.pageId, operation }
}
