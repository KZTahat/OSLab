import { describe, expect, it } from 'vitest'
import { algorithmRegistry } from '../core/algorithms/algorithmRegistry'
import { SimulationEngine } from '../core/engine/SimulationEngine'
import { educationContent } from './content'
import { practicalExamples } from './examples'
import { academicReferences } from './references'

const examples = Object.values(practicalExamples).flat()

it('covers exactly the registered algorithms with study content, insights and valid sources', () => {
  expect(Object.keys(educationContent).sort()).toEqual(algorithmRegistry.map(({ id }) => id).sort())
  for (const { id } of algorithmRegistry) {
    const content = educationContent[id]
    expect(content.overview.length).toBeGreaterThan(20)
    expect(content.replacement.length).toBeGreaterThan(20)
    expect(content.structure.length).toBeGreaterThan(20)
    expect(content.steps.map(({ term }) => term)).toEqual([
      'Request',
      'Hit',
      'Fault with space',
      'Fault when full',
    ])
    expect(content.complexity.length).toBeGreaterThanOrEqual(6)
    expect(content.advantages.length).toBeGreaterThan(0)
    expect(content.disadvantages.length).toBeGreaterThan(0)
    expect(content.characteristics.length).toBeGreaterThan(0)
    expect(content.references.length).toBeGreaterThanOrEqual(2)
    expect(content.references.length).toBeLessThanOrEqual(4)
    expect(new Set(content.references).size).toBe(content.references.length)
    for (const source of content.references) expect(academicReferences[source]).toBeDefined()
    for (const example of content.examples) expect(example.configuration.algorithm).toBe(id)
  }
})

it('has complete academic metadata and HTTPS URLs without fetching them in tests', () => {
  for (const resource of Object.values(academicReferences)) {
    for (const field of [
      'citation',
      'title',
      'author',
      'type',
      'publication',
      'section',
      'description',
      'access',
    ] as const) {
      expect(resource[field].length).toBeGreaterThan(0)
    }
    expect(new URL(resource.url).protocol).toBe('https:')
  }
  expect(new Set(Object.values(academicReferences).map(({ citation }) => citation)).size).toBe(
    Object.keys(academicReferences).length,
  )
})

it('uses unique example IDs and configurations within UI limits', () => {
  expect(new Set(examples.map(({ id }) => id)).size).toBe(examples.length)
  for (const { configuration } of examples) {
    expect(configuration.capacity).toBeGreaterThanOrEqual(1)
    expect(configuration.capacity).toBeLessThanOrEqual(8)
    expect(configuration.mode).toBe('sequence')
    expect(configuration.references.length).toBeGreaterThan(0)
    expect(configuration.references.length).toBeLessThanOrEqual(200)
    if (configuration.algorithm === 'nru') {
      expect(configuration.options.resetInterval).toBeGreaterThan(0)
    }
  }
})

describe('published example results verified with the existing engine', () => {
  it.each(examples)('$id', ({ configuration, expected }) => {
    const engine = new SimulationEngine(configuration)
    const history = engine.runAll()
    const snapshot = engine.snapshot()
    expect(snapshot.statistics.pageHits).toBe(expected.hits)
    expect(snapshot.statistics.pageFaults).toBe(expected.faults)
    expect(snapshot.statistics.replacements).toBe(expected.victims.length)
    expect(snapshot.statistics.diskWriteBacks).toBe(expected.writeBacks)
    expect(
      history.flatMap(({ result }) => (result.replacement ? [result.evicted.pageId] : [])),
    ).toEqual(expected.victims)
    expect(snapshot.policy?.frames.map(({ page }) => page?.pageId)).toEqual(expected.frames)
    expect(snapshot.status).toBe('completed')
  })
})

it('demonstrates recency movement without relocating physical frames', () => {
  const engine = new SimulationEngine(practicalExamples.lru[0].configuration)
  const history = engine.runAll()
  expect(history[3].after.nodes.map(({ pageId }) => pageId)).toEqual([2, 3, 1])
  expect(history[3].after.frames.map(({ page }) => page?.pageId)).toEqual([1, 2, 3])
  expect(history[3].result.events.some(({ type }) => type === 'node-moved')).toBe(true)
})

it('compares LFU and MFU using identical input and capacity', () => {
  const lfu = practicalExamples.lfu[0].configuration
  const mfu = practicalExamples.mfu[0].configuration
  expect(lfu.references).toEqual(mfu.references)
  expect(lfu.capacity).toBe(mfu.capacity)
})

it('demonstrates future-distance selection and the final never-again FIFO tie', () => {
  const history = new SimulationEngine(practicalExamples.optimal[0].configuration).runAll()
  expect(history[3].result).toMatchObject({
    decision: { victim: { pageId: 2 }, reason: { kind: 'farthest-future', nextUse: 2 } },
  })
  expect(history[6].result).toMatchObject({
    decision: { victim: { pageId: 1 }, reason: { nextUse: null, fifoTieBreak: true } },
  })
})

it('demonstrates matching Clock and Second Chance victims with different node operations', () => {
  const queue = new SimulationEngine(practicalExamples['second-chance'][0].configuration).runAll()
  const clock = new SimulationEngine(practicalExamples.clock[0].configuration).runAll()
  expect(queue.map(({ after }) => after.frames)).toEqual(clock.map(({ after }) => after.frames))
  expect(queue[4].result.events.filter(({ type }) => type === 'second-chance')).toHaveLength(3)
  expect(clock[4].result.events.filter(({ type }) => type === 'reference-cleared')).toHaveLength(3)
  expect(clock[4].result.events.some(({ type }) => type === 'node-reused')).toBe(true)
  expect(clock[4].after.nodes.map(({ nodeId }) => nodeId)).toEqual(
    clock[3].after.nodes.map(({ nodeId }) => nodeId),
  )
})

it('demonstrates all four NRU classes, reset timing and preserved modified bits', () => {
  const history = new SimulationEngine(practicalExamples.nru[0].configuration).runAll()
  expect(history[4].result.events).toContainEqual({ type: 'reference-reset', beforeSequence: 5 })
  expect(history[5].after.metadata).toMatchObject({
    classes: [
      { pageId: 1, class: 0 },
      { pageId: 2, class: 1 },
      { pageId: 3, class: 2 },
      { pageId: 4, class: 3 },
    ],
  })
  expect(history[7].result).toMatchObject({
    evicted: { pageId: 2, modified: true },
    writeBackRequired: true,
  })
  const shortReset = new SimulationEngine(practicalExamples.nru[1].configuration).runAll()
  expect(shortReset[2].result.events).toContainEqual({ type: 'reference-reset', beforeSequence: 3 })
})
