import type { PolicyEvent, ReplacementReason } from '../core/models/PageAccessResult'
import type { AlgorithmId } from '../core/models/PolicySnapshot'

export const algorithmNotes: Record<AlgorithmId, { strategy: string; metadata: string }> = {
  fifo: {
    strategy: 'Replace the oldest loaded page at the head; append new pages at the tail.',
    metadata: 'Head is oldest and tail is newest. Hits leave queue order unchanged.',
  },
  lru: {
    strategy: 'Replace the least recently used page. Each hit moves its existing node to the tail.',
    metadata:
      'Head is least recently used; tail is most recently used. Next and previous arrows show both directions. Frames stay in place.',
  },
  lfu: {
    strategy: 'Inspect resident pages and replace the one with the lowest access frequency.',
    metadata:
      'Frequency counts accesses during the current residency. Equal frequencies use FIFO tie-breaking; list order is not sorted.',
  },
  mfu: {
    strategy: 'Inspect resident pages and replace the one with the highest access frequency.',
    metadata:
      'Frequency counts accesses during the current residency. Equal frequencies use FIFO tie-breaking; list order is not sorted.',
  },
  optimal: {
    strategy:
      'Replace the page whose next use is farthest in the future, or which is never used again.',
    metadata:
      'Candidate events report next use as a distance from this reference. Never means absent from the remaining sequence. Ties use FIFO.',
  },
  'second-chance': {
    strategy:
      'Inspect the head: clear a set reference bit and rotate that page to the tail; evict the first page with R = 0.',
    metadata:
      'R is the reference bit. Rotation preserves the page and frame but allocates a new queue node in this implementation.',
  },
  clock: {
    strategy:
      'Follow the clock hand around the ring, clearing set reference bits until a page with R = 0 is found.',
    metadata:
      'R is the reference bit. The hand identifies the next candidate. Replacement reuses the circular node and advances the hand.',
  },
  nru: {
    strategy:
      'Replace a page in the lowest nonempty reference/modified class, using FIFO to break ties.',
    metadata:
      'Classes: 0 = (R0, M0), 1 = (R0, M1), 2 = (R1, M0), 3 = (R1, M1). Periodic resets clear R and preserve M.',
  },
}

export function describeReason(reason: ReplacementReason): string {
  const tie = 'fifoTieBreak' in reason && reason.fifoTieBreak ? ' FIFO breaks the tie.' : ''

  switch (reason.kind) {
    case 'oldest-loaded':
      return 'It is the oldest loaded page.'
    case 'least-recent':
      return 'It is the least recently used page.'
    case 'lowest-frequency':
      return `It has the lowest frequency (${reason.frequency}).${tie}`
    case 'highest-frequency':
      return `It has the highest frequency (${reason.frequency}).${tie}`
    case 'farthest-future':
      return `${reason.nextUse === null ? 'It is never used again.' : `Its next use is farthest away (${reason.nextUse + 1} references ahead).`}${tie}`
    case 'reference-bit-zero':
      return 'Its reference bit is zero.'
    case 'lowest-nru-class':
      return `It belongs to the lowest available NRU class (${reason.class}).${tie}`
  }
}

export function eventPage(event: PolicyEvent | undefined): number | null {
  if (!event) return null
  if ('pageId' in event) return event.pageId
  if ('page' in event) return event.page.pageId
  if ('node' in event) return event.node.pageId
  if (event.type === 'victim-selected') return event.decision.victim.pageId
  if (event.type === 'accessed') return event.reference.pageId
  if (
    event.type === 'metadata-updated' ||
    event.type === 'node-moved' ||
    event.type === 'node-reused'
  )
    return event.after.pageId

  return null
}

export function describeEvent(event: PolicyEvent): string {
  switch (event.type) {
    case 'accessed':
      return `${event.reference.operation === 'write' ? 'Write' : 'Read'} page ${event.reference.pageId}.`
    case 'hit':
      return `Page ${event.pageId} is resident. Page hit.`
    case 'fault':
      return `Page ${event.pageId} is not resident. Page fault.`
    case 'empty-frame':
      return `Use empty frame ${event.frameIndex}.`
    case 'metadata-updated':
      return `Update page ${event.after.pageId}: frequency ${event.before.frequency} → ${event.after.frequency}, R = ${Number(event.after.referenced)}, M = ${Number(event.after.modified)}.`
    case 'node-inserted':
      return `Insert node #${event.node.nodeId} for page ${event.node.pageId}; next ${event.node.nextNodeId === null ? 'null' : `#${event.node.nextNodeId}`}.`
    case 'node-removed':
      return `Remove node #${event.node.nodeId} for page ${event.node.pageId} from the list.`
    case 'node-moved':
      return `Move existing node #${event.after.nodeId} (page ${event.after.pageId}) to the most recently used tail. Its physical frame stays ${event.after.frameIndex}.`
    case 'node-reused':
      return `Reuse circular node #${event.after.nodeId}: page ${event.before.pageId} → ${event.after.pageId}.`
    case 'frequency-evaluated':
      return `Inspect page ${event.pageId}: frequency ${event.frequency}.`
    case 'future-evaluated':
      return `Inspect page ${event.pageId}: ${event.nextUse === null ? 'never used again' : `next use ${event.nextUse + 1} references ahead`}.`
    case 'nru-evaluated':
      return `Inspect page ${event.pageId}: NRU class ${event.class}.`
    case 'candidate-inspected':
      return `Inspect candidate page ${event.pageId}, node #${event.nodeId}: R = ${Number(event.referenced)}.`
    case 'reference-cleared':
      return `Clear R to 0 for page ${event.pageId} (${event.cause}); modified bit is unchanged.`
    case 'second-chance':
      return `Page ${event.pageId} receives a second chance and rotates to the tail. Node #${event.removedNodeId} → #${event.insertedNodeId}; its frame is unchanged.`
    case 'hand-advanced':
      return `Clock hand advances from ${event.before === null ? 'unset' : `node #${event.before}`} to node #${event.after}.`
    case 'reference-reset':
      return `Periodic reference-bit reset before access ${event.beforeSequence}. Modified bits are preserved.`
    case 'victim-selected':
      return `Select victim page ${event.decision.victim.pageId}. ${describeReason(event.decision.reason)}`
    case 'evicted':
      return `Evict page ${event.page.pageId} from frame ${event.page.frameIndex}.`
    case 'loaded':
      return `Load page ${event.page.pageId} into frame ${event.page.frameIndex}.`
    case 'write-back-required':
      return `Dirty page ${event.page.pageId} requires a simulated disk write-back.`
  }
}
