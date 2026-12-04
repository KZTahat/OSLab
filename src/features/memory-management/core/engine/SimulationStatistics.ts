import type { PageAccessResult } from '../models/PageAccessResult'

export interface SimulationStatistics {
  readonly totalReferences: number
  readonly pageHits: number
  readonly pageFaults: number
  readonly replacements: number
  readonly pagesLoaded: number
  readonly readAccesses: number
  readonly writeAccesses: number
  readonly cleanEvictions: number
  readonly dirtyEvictions: number
  readonly diskReads: number
  readonly diskWriteBacks: number
  readonly hitRatio: number
  readonly faultRatio: number
}

export function initialStatistics(): SimulationStatistics {

  return {
    totalReferences: 0, pageHits: 0, pageFaults: 0, replacements: 0, pagesLoaded: 0,
    readAccesses: 0, writeAccesses: 0, cleanEvictions: 0, dirtyEvictions: 0,
    diskReads: 0, diskWriteBacks: 0, hitRatio: 0, faultRatio: 0,
  }
}

export function accumulateStatistics(previous: SimulationStatistics, result: PageAccessResult): SimulationStatistics {
  const totalReferences = previous.totalReferences + 1
  const pageHits = previous.pageHits + Number(result.kind === 'hit')
  const pageFaults = previous.pageFaults + Number(result.kind === 'fault')
  const dirty = result.replacement && result.writeBackRequired

  return {
    totalReferences, pageHits, pageFaults,
    replacements: previous.replacements + Number(result.replacement),
    pagesLoaded: pageFaults,
    readAccesses: previous.readAccesses + Number(result.reference.operation === 'read'),
    writeAccesses: previous.writeAccesses + Number(result.reference.operation === 'write'),
    cleanEvictions: previous.cleanEvictions + Number(result.replacement && !dirty),
    dirtyEvictions: previous.dirtyEvictions + Number(dirty),
    diskReads: pageFaults,
    diskWriteBacks: previous.diskWriteBacks + Number(dirty),
    hitRatio: pageHits / totalReferences,
    faultRatio: pageFaults / totalReferences,
  }
}
