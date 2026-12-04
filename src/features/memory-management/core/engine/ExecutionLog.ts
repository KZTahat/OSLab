import type { PageId } from '../models/Page'
import type { PageAccessResult, PolicyEvent } from '../models/PageAccessResult'
import type { AlgorithmId } from '../models/PolicySnapshot'
import { freezeData } from './SimulationState'
import type { SimulationStep } from './SimulationState'

interface LogContext {
  readonly stepNumber: number
  readonly algorithm: AlgorithmId
  readonly pageId: PageId
  readonly frameIndex: number | null
  readonly relatedPageId: PageId | null
}

export type ExecutionLogEntry = LogContext & (
  | { readonly level: 'outcome'; readonly result: PageAccessResult }
  | { readonly level: 'detail'; readonly eventIndex: number; readonly event: PolicyEvent }
)

/** Derive on demand: payloads refer to the step's immutable facts, never a second event store. */
export function createExecutionLog(step: SimulationStep, detailed = false): readonly ExecutionLogEntry[] {
  const result = step.result
  const context: LogContext = {
    stepNumber: step.stepNumber,
    algorithm: step.after.algorithm,
    pageId: result.reference.pageId,
    frameIndex: result.frameIndex,
    relatedPageId: result.replacement ? result.evicted.pageId : null,
  }
  const entries: ExecutionLogEntry[] = [{ ...context, level: 'outcome', result }]

  if (detailed) {
    result.events.forEach((event, eventIndex) => {
      const pageId = 'pageId' in event ? event.pageId
        : 'page' in event ? event.page.pageId
        : 'node' in event ? event.node.pageId
        : event.type === 'victim-selected' ? event.decision.victim.pageId
        : event.type === 'metadata-updated' || event.type === 'node-moved' || event.type === 'node-reused' ? event.after.pageId
        : result.reference.pageId
      const page = step.after.residentPages.find((resident) => resident.pageId === pageId)
        ?? step.before.residentPages.find((resident) => resident.pageId === pageId)
      entries.push({
        ...context, level: 'detail', eventIndex, event, pageId,
        frameIndex: 'frameIndex' in event ? event.frameIndex : page?.frameIndex ?? null,
      })
    })
  }

  return freezeData(entries)
}

export function formatExecutionLog(entry: ExecutionLogEntry): string {
  const prefix = `Step ${entry.stepNumber}:`

  if (entry.level === 'outcome') {
    if (entry.result.kind === 'hit') {
      return `${prefix} Page ${entry.pageId} was found in memory.`
    }

    if (entry.result.replacement) {
      return `${prefix} Page ${entry.relatedPageId} was evicted (${entry.result.decision.reason.kind}); page ${entry.pageId} was loaded into frame ${entry.frameIndex}.`
    }

    return `${prefix} Page ${entry.pageId} was loaded into empty frame ${entry.frameIndex}.`
  }

  if (entry.event.type === 'write-back-required') {
    return `${prefix} Dirty page ${entry.pageId} required a simulated write-back.`
  }

  if (entry.event.type === 'second-chance') {
    return `${prefix} Page ${entry.pageId} was granted a second chance.`
  }

  return `${prefix} ${entry.event.type}.`
}
