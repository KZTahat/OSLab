import { resolveReference } from '../models/Page'
import type { PageReference, ResolvedPageReference } from '../models/Page'
import { SimulationError } from './SimulationError'

export interface ReferenceValidationIssue {
  readonly token: string
  /** Zero-based UTF-16 character offset (array index for typed references). */
  readonly position: number
  readonly message: string
}

export type ReferenceParseResult =
  | { readonly ok: true; readonly references: readonly ResolvedPageReference[] }
  | { readonly ok: false; readonly issues: readonly ReferenceValidationIssue[] }

/** Whitespace separates tokens; commas require a nonempty field on both sides. */
export function parseReferenceString(input: string): ReferenceParseResult {
  if (typeof input !== 'string') {
    return { ok: false, issues: [{ token: '', position: 0, message: 'Reference input must be text' }] }
  }

  if (input.trim() === '') {
    return { ok: true, references: [] }
  }

  const references: ResolvedPageReference[] = []
  const issues: ReferenceValidationIssue[] = []
  let offset = 0

  for (const field of input.split(',')) {
    if (field.trim() === '') {
      issues.push({ token: '', position: offset, message: 'Empty comma-separated reference' })
    }

    for (const match of field.matchAll(/\S+/g)) {
      const token = match[0]
      const parsed = /^([rw]?)(\d+)$/i.exec(token)
      const pageId = parsed === null ? NaN : Number(parsed[2])

      if (parsed === null || !Number.isSafeInteger(pageId)) {
        issues.push({ token, position: offset + match.index, message: 'Expected a non-negative safe integer, optionally prefixed R or W' })
      } else {
        references.push({ pageId, operation: parsed[1].toLowerCase() === 'w' ? 'write' : 'read' })
      }
    }

    offset += field.length + 1
  }

  return issues.length === 0 ? { ok: true, references } : { ok: false, issues }
}

export function validateReferences(input: readonly PageReference[]): readonly ResolvedPageReference[] {
  if (!Array.isArray(input)) {
    throw new SimulationError('invalid-reference', 'References must be an array')
  }

  // Array.from also visits sparse slots, which must not silently become skipped accesses.
  return Array.from(input, (reference, index) => {
    try {
      return resolveReference(reference)
    } catch (cause) {
      throw new SimulationError('invalid-reference', `Invalid reference at index ${index}`, cause)
    }
  })
}
