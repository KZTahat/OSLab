import { expect, it } from 'vitest'
import type { AlgorithmId } from '../models/PolicySnapshot'
import { algorithmRegistry, createPolicy } from './algorithmRegistry'
import { FIFO } from './FIFO'
import { expectInvariants, frames, run, victim } from './test-helpers'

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

it.each(golden)('$algorithm matches every standard victim and physical frame state', (expected) => {
  const policy = createPolicy({ algorithm: expected.algorithm, capacity: 3 })
  let hits = 0
  let faults = 0
  let replacements = 0

  for (const [index, pageId] of standard.entries()) {
    const result = policy.access({ pageId }, { futureReferences: standard.slice(index + 1).map((future) => ({ pageId: future })) })
    hits += Number(result.kind === 'hit')
    faults += Number(result.kind === 'fault')
    replacements += Number(result.replacement)
    expect(victim(result)).toBe(expected.victims[index])
    expect(frames(policy)).toEqual(expected.states[index])
    expectInvariants(policy)
  }

  expect({ hits, faults, replacements }).toEqual({ hits: expected.hits, faults: expected.faults, replacements: expected.replacements })
})

it.each([{ capacity: 3, faults: 9 }, { capacity: 4, faults: 10 }])('FIFO demonstrates Belady anomaly with $capacity frames', ({ capacity, faults }) => {
  const results = run(new FIFO(capacity), [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5])

  expect(results.filter((result) => result.kind === 'fault')).toHaveLength(faults)
})

it.each([
  { algorithm: 'lfu', victims: [null, null, null, null, 2, 3, 4], final: [1, 5, 2] },
  { algorithm: 'mfu', victims: [null, null, null, null, 1, null, 2], final: [4, 5, 3] },
  { algorithm: 'second-chance', victims: [null, null, null, null, 1, null, 3], final: [4, 2, 5] },
  { algorithm: 'clock', victims: [null, null, null, null, 1, null, 3], final: [4, 2, 5] },
  { algorithm: 'nru', victims: [null, null, null, null, 1, null, 3], final: [4, 2, 5] },
] satisfies { algorithm: AlgorithmId; victims: (number | null)[]; final: number[] }[])('$algorithm matches an independently worked policy-variant example', ({ algorithm, victims, final }) => {
  const policy = createPolicy({ algorithm, capacity: 3 })
  const results = run(policy, [1, 2, 3, 1, 4, 2, 5])

  expect(results.map(victim)).toEqual(victims)
  expect(frames(policy)).toEqual(final)
})

/** Independent brute-force oracle enumerates every possible eviction, not OPT's rule. */
function minimumFaults(references: readonly number[], capacity: number, residents: readonly number[] = []): number {
  const [page, ...remaining] = references

  if (page === undefined) {
    return 0
  }

  if (residents.includes(page)) {
    return minimumFaults(remaining, capacity, residents)
  }

  if (residents.length < capacity) {
    return 1 + minimumFaults(remaining, capacity, [...residents, page])
  }

  return 1 + Math.min(...residents.map((_, index) => minimumFaults(
    remaining, capacity, residents.map((resident, candidate) => candidate === index ? page : resident),
  )))
}

function* shortSequences(prefix: number[] = []): Generator<number[]> {
  yield prefix

  if (prefix.length < 5) {
    for (const page of [0, 1, 2]) {
      yield* shortSequences([...prefix, page])
    }
  }
}

it.each([1, 2, 3])('exhaustively verifies OPT optimality and Clock/Second Chance equivalence at capacity %s', (capacity) => {
  for (const references of shortSequences()) {
    const traces = algorithmRegistry.map((descriptor) => {
      const policy = descriptor.create(capacity)
      const results = references.map((pageId, index) => policy.access({ pageId }, {
        futureReferences: references.slice(index + 1).map((future) => ({ pageId: future })),
      }))

      return { id: policy.id, faults: results.filter((result) => result.kind === 'fault').length, victims: results.map(victim), frames: frames(policy) }
    })
    const optimum = traces.find((trace) => trace.id === 'optimal')
    expect(optimum?.faults).toBe(minimumFaults(references, capacity))

    for (const trace of traces) {
      expect(trace.faults).toBeGreaterThanOrEqual(optimum?.faults ?? Infinity)
    }

    const clock = traces.find((trace) => trace.id === 'clock')
    const queue = traces.find((trace) => trace.id === 'second-chance')
    expect(clock?.victims).toEqual(queue?.victims)
    expect(clock?.frames).toEqual(queue?.frames)
  }
})
