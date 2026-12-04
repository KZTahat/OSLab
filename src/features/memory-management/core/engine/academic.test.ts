import { expect, it } from 'vitest'
import { algorithmRegistry } from '../algorithms/algorithmRegistry'
import type { AlgorithmId } from '../models/PolicySnapshot'
import { parseReferenceString } from './ReferenceStringParser'
import { SimulationEngine } from './SimulationEngine'
import type { SimulationStatistics } from './SimulationStatistics'

const standard = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2]

// Hand-worked traces: each row is physical frames after that access, not list order.
const golden: {
  algorithm: AlgorithmId
  hits: number
  faults: number
  replacements: number
  victims: (number | null)[]
  states: (number | null)[][]
}[] = [
  {
    algorithm: 'fifo', hits: 3, faults: 10, replacements: 7,
    victims: [null, null, null, 7, null, 0, 1, 2, 3, 0, 4, null, null],
    states: [[7, null, null], [7, 0, null], [7, 0, 1], [2, 0, 1], [2, 0, 1], [2, 3, 1], [2, 3, 0], [4, 3, 0], [4, 2, 0], [4, 2, 3], [0, 2, 3], [0, 2, 3], [0, 2, 3]],
  },
  {
    algorithm: 'lru', hits: 4, faults: 9, replacements: 6,
    victims: [null, null, null, 7, null, 1, null, 2, 3, 0, 4, null, null],
    states: [[7, null, null], [7, 0, null], [7, 0, 1], [2, 0, 1], [2, 0, 1], [2, 0, 3], [2, 0, 3], [4, 0, 3], [4, 0, 2], [4, 3, 2], [0, 3, 2], [0, 3, 2], [0, 3, 2]],
  },
  {
    algorithm: 'optimal', hits: 6, faults: 7, replacements: 4,
    victims: [null, null, null, 7, null, 1, null, 0, null, null, 4, null, null],
    states: [[7, null, null], [7, 0, null], [7, 0, 1], [2, 0, 1], [2, 0, 1], [2, 0, 3], [2, 0, 3], [2, 4, 3], [2, 4, 3], [2, 4, 3], [2, 0, 3], [2, 0, 3], [2, 0, 3]],
  },
]

it.each(golden)('$algorithm engine matches every hand-worked victim and frame state', (expected) => {
  const engine = new SimulationEngine({ algorithm: expected.algorithm, capacity: 3, mode: 'sequence', references: standard.map((pageId) => ({ pageId })) })
  const steps = engine.runAll()
  expect(steps).toHaveLength(13)
  expect(steps.map((step) => step.result.replacement ? step.result.evicted.pageId : null)).toEqual(expected.victims)
  expect(steps.map((step) => step.after.frames.map((frame) => frame.page?.pageId ?? null))).toEqual(expected.states)
  expect(engine.getStatistics()).toMatchObject({ pageHits: expected.hits, pageFaults: expected.faults, replacements: expected.replacements })
})

it.each([{ capacity: 3, faults: 9 }, { capacity: 4, faults: 10 }])('engine reproduces Belady anomaly at $capacity frames', ({ capacity, faults }) => {
  const engine = new SimulationEngine({ algorithm: 'fifo', capacity, mode: 'sequence', references: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5].map((pageId) => ({ pageId })) })
  engine.runAll()
  expect(engine.getStatistics().pageFaults).toBe(faults)
})

function expectStatistics(statistics: SimulationStatistics): void {
  expect(statistics.totalReferences).toBe(statistics.pageHits + statistics.pageFaults)
  expect(statistics.totalReferences).toBe(statistics.readAccesses + statistics.writeAccesses)
  expect(statistics.replacements).toBeLessThanOrEqual(statistics.pageFaults)
  expect(statistics.pagesLoaded).toBe(statistics.pageFaults)
  expect(statistics.diskReads).toBe(statistics.pageFaults)
  expect(statistics.cleanEvictions + statistics.dirtyEvictions).toBe(statistics.replacements)
  expect(statistics.diskWriteBacks).toBe(statistics.dirtyEvictions)
  expect(statistics.hitRatio + statistics.faultRatio).toBeCloseTo(statistics.totalReferences === 0 ? 0 : 1)
}

it.each(algorithmRegistry)('$id engine verifies repeated/unique references and all cumulative statistics invariants', ({ id }) => {
  for (const workload of [
    { references: [1, 1, 1, 1, 1], hits: 4, faults: 1, replacements: 0 },
    { references: [1, 2, 3, 4, 5, 6], hits: 0, faults: 6, replacements: 3 },
  ]) {
    const engine = new SimulationEngine({ algorithm: id, capacity: 3, mode: 'sequence', references: workload.references.map((pageId, index) => ({ pageId, operation: index % 2 === 0 ? 'write' : 'read' })) })
    expectStatistics(engine.getStatistics())
    const steps = engine.runAll()
    expect(engine.getStatistics()).toMatchObject({ totalReferences: workload.references.length, pageHits: workload.hits, pageFaults: workload.faults, replacements: workload.replacements })
    steps.forEach((step) => { expectStatistics(step.statistics) })
  }
})

it.each(algorithmRegistry)('$id gives equivalent steps, run-all, reset, restart, independent sessions and history review', ({ id }) => {
  const configuration = { algorithm: id, capacity: 3, mode: 'sequence' as const, references: standard.map((pageId, index) => ({ pageId, operation: index % 3 === 0 ? 'write' as const : 'read' as const })) }
  const batch = new SimulationEngine(configuration)
  batch.runAll()
  const stepwise = new SimulationEngine(configuration)

  while (stepwise.hasMoreReferences()) {
    stepwise.next()
    stepwise.returnToInitial()
    stepwise.returnToLatest()
  }

  expect(stepwise.getHistory()).toEqual(batch.getHistory())
  expect(stepwise.getStatistics()).toEqual(batch.getStatistics())
  stepwise.reset()
  stepwise.runAll()
  expect(stepwise.getHistory()).toEqual(batch.getHistory())
  stepwise.restart()
  stepwise.runAll()
  expect(stepwise.getHistory()).toEqual(batch.getHistory())
})

it('counts dirty write-backs only on eviction and preserves dirty bits through reads', () => {
  const parsed = parseReferenceString('W1 R1 R2 R3')
  expect(parsed.ok).toBe(true)

  if (!parsed.ok) {
    throw new Error('Fixture must parse')
  }

  const engine = new SimulationEngine({ algorithm: 'fifo', capacity: 1, mode: 'sequence', references: parsed.references })
  const first = engine.next()
  expect(first.statistics.diskWriteBacks).toBe(0)
  const second = engine.next()
  expect(second.after.frames[0].page?.modified).toBe(true)
  const third = engine.next()
  expect(third.statistics).toEqual({ totalReferences: 3, pageHits: 1, pageFaults: 2, replacements: 1, pagesLoaded: 2, readAccesses: 2, writeAccesses: 1, cleanEvictions: 0, dirtyEvictions: 1, diskReads: 2, diskWriteBacks: 1, hitRatio: 1 / 3, faultRatio: 2 / 3 })
  expect(engine.next().statistics).toMatchObject({ cleanEvictions: 1, dirtyEvictions: 1, replacements: 2 })
})
