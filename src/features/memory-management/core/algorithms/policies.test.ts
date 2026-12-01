import { describe, expect, it } from 'vitest'
import { algorithmRegistry, createPolicy } from './algorithmRegistry'
import { access, expectInvariants, frames, run, victim } from './test-helpers'

describe.each(algorithmRegistry)('$shortName shared policy contract', (descriptor) => {
  it('starts empty with stable frame indexes and serializable metadata', () => {
    const policy = descriptor.create(3)

    expect(policy.id).toBe(descriptor.id)
    expect(policy.displayName).toBe(descriptor.displayName)
    expect(policy.snapshot().sequence).toBe(0)
    expect(policy.getResidentPages()).toEqual([])
    expect(frames(policy)).toEqual([null, null, null])
    expectInvariants(policy)
  })

  it('fills the lowest empty frames, defaults to reads, and detects hits', () => {
    const policy = descriptor.create(3)
    const first = policy.access({ pageId: 0 }, { futureReferences: [] })
    const second = access(policy, 2)
    const hit = access(policy, 0)

    expect(first).toMatchObject({ kind: 'fault', replacement: false, frameIndex: 0, reference: { operation: 'read' } })
    expect(second).toMatchObject({ kind: 'fault', replacement: false, frameIndex: 1 })
    expect(hit).toMatchObject({ kind: 'hit', replacement: false, frameIndex: 0, page: { frequency: 2, loadedAt: 1, lastAccessAt: 3 } })
    expect(frames(policy)).toEqual([0, 2, null])
    expect(policy.getResidentPages()).toHaveLength(2)
    expectInvariants(policy)
  })

  it('preserves physical frames through every hit', () => {
    const policy = descriptor.create(3)
    run(policy, [7, 8, 9])

    for (const pageId of [7, 9, 8, 7]) {
      expect(access(policy, pageId).kind).toBe('hit')
      expect(frames(policy)).toEqual([7, 8, 9])
      expectInvariants(policy)
    }
  })

  it('reports dirty eviction and reuses its frame with fresh residency metadata', () => {
    const policy = descriptor.create(1)
    access(policy, 4, 'write')
    access(policy, 4)
    const result = access(policy, 5)

    expect(result).toMatchObject({
      kind: 'fault', replacement: true, frameIndex: 0, writeBackRequired: true,
      evicted: { pageId: 4, modified: true, frequency: 2, loadedAt: 1, lastAccessAt: 2 },
      loaded: { pageId: 5, modified: false, frequency: 1, loadedAt: 3, lastAccessAt: 3 },
      decision: { victim: { pageId: 4 } },
    })
    expect(result.events.map((event) => event.type)).toContain('write-back-required')
    expectInvariants(policy)
  })

  it('sets dirty on a write hit and never clears it on a read', () => {
    const policy = descriptor.create(2)
    access(policy, 1)
    expect(access(policy, 1, 'write')).toMatchObject({ kind: 'hit', page: { modified: true } })
    expect(access(policy, 1)).toMatchObject({ kind: 'hit', page: { modified: true } })
    expectInvariants(policy)
  })

  it('does not request write-back for a clean victim', () => {
    const policy = descriptor.create(1)
    access(policy, 1)
    const result = access(policy, 2)

    expect(result).toMatchObject({ replacement: true, writeBackRequired: false })
    expect(result.events.some((event) => event.type === 'write-back-required')).toBe(false)
  })

  it('keeps returned snapshots, getters, results, and event payloads detached', () => {
    const policy = descriptor.create(2)
    const loaded = access(policy, 1)
    access(policy, 2)
    const snapshot = policy.snapshot()
    const getters = [policy.getFrames(), policy.getResidentPages(), policy.getOrdering(), policy.getMetadata()]
    const before = JSON.stringify({ loaded, snapshot, getters })

    run(policy, [1, 3, 4, 1, 2])
    policy.reset()
    access(policy, 8, 'write')
    expect(JSON.stringify({ loaded, snapshot, getters })).toBe(before)

    // Simulate an untyped consumer: mutations of exported copies must stay local.
    const current = policy.snapshot()
    Reflect.set(current.residentPages[0], 'frequency', 999)
    Reflect.set(current.nodes[0], 'pageId', 999)
    const framePage = current.frames[0].page

    if (framePage !== null) {
      Reflect.set(framePage, 'modified', false)
    }

    expect(policy.getResidentPages()[0]).toMatchObject({ pageId: 8, frequency: 1, modified: true })
    expectInvariants(policy)
  })

  it('resets to the same initial state and replays deterministically', () => {
    const policy = descriptor.create(3)
    const initial = policy.snapshot()
    const first = run(policy, [1, 2, 1, 3, 4, 5])
    const end = policy.snapshot()
    policy.reset()
    policy.reset()
    expect(policy.snapshot()).toEqual(initial)
    expect(run(policy, [1, 2, 1, 3, 4, 5])).toEqual(first)
    expect(policy.snapshot()).toEqual(end)
  })

  it('supports repeated replacements and hits with one frame', () => {
    const policy = descriptor.create(1)
    const results = run(policy, [1, 1, 2, 2, 3, 1])

    expect(results.map((result) => result.kind)).toEqual(['fault', 'hit', 'fault', 'hit', 'fault', 'fault'])
    expect(results.map(victim)).toEqual([null, null, 1, null, 2, 3])
    expect(frames(policy)).toEqual([1])
  })

  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, 0x100000000])('rejects invalid capacity %s', (capacity) => {
    expect(() => descriptor.create(capacity)).toThrow(RangeError)
  })

  it.each([-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('rejects invalid page %s without any mutation', (pageId) => {
    const policy = descriptor.create(2)
    run(policy, [1, 2, 1, 2])
    const before = policy.snapshot()

    expect(() => access(policy, pageId)).toThrow(RangeError)
    expect(policy.snapshot()).toEqual(before)
  })

  it.each([null, undefined, 1, {}, { pageId: '1' }, { pageId: 1, operation: 'execute' }, { pageId: 1, operation: null }])(
    'rejects malformed reference %j atomically', (reference) => {
      const policy = descriptor.create(2)
      run(policy, [1, 2, 1, 2])
      const before = policy.snapshot()

      expect(() => Reflect.apply(policy.access, policy, [reference, { futureReferences: [] }])).toThrow()
      expect(policy.snapshot()).toEqual(before)
    },
  )

  it('keeps separate factory instances independent', () => {
    const first = createPolicy({ algorithm: descriptor.id, capacity: 2 })
    const second = createPolicy({ algorithm: descriptor.id, capacity: 2 })
    const empty = second.snapshot()
    run(first, [1, 2, 3])
    expect(second.snapshot()).toEqual(empty)
    access(second, 9)
    first.reset()
    expect(frames(second)).toEqual([9, null])
  })

  it.each([
    { references: [1, 1, 1, 1, 1], hits: 4, faults: 1, replacements: 0 },
    { references: [1, 2, 3, 4, 5, 6], hits: 0, faults: 6, replacements: 3 },
  ])('handles reference string $references', ({ references, hits, faults, replacements }) => {
    const results = run(descriptor.create(3), references)

    expect(results.filter((result) => result.kind === 'hit')).toHaveLength(hits)
    expect(results.filter((result) => result.kind === 'fault')).toHaveLength(faults)
    expect(results.filter((result) => result.replacement)).toHaveLength(replacements)
  })

  it('maintains lookup, frame, and link consistency through a deterministic workload', () => {
    const policy = descriptor.create(4)
    let seed = 789

    for (let step = 0; step < 80; step += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const pageId = seed % 7
      const resident = policy.getResidentPages().find((page) => page.pageId === pageId)
      const result = access(policy, pageId, step % 3 === 0 ? 'write' : 'read')

      expect(result.kind).toBe(resident === undefined ? 'fault' : 'hit')

      if (resident !== undefined) {
        expect(result.frameIndex).toBe(resident.frameIndex)
      }

      expectInvariants(policy)
    }
  })
})

it('registers exactly eight unique algorithms and rejects unknown identifiers', () => {
  expect(algorithmRegistry).toHaveLength(8)
  expect(new Set(algorithmRegistry.map((entry) => entry.id)).size).toBe(8)
  expect(() => Reflect.apply(createPolicy, undefined, [{ algorithm: 'unknown', capacity: 3 }])).toThrow('Unknown')
})

it.each([null, undefined, [], 3, {}, { algorithm: 'fifo', capacity: 2, options: {} }, { algorithm: 'fifo', capacity: 2, typo: 1 }])(
  'factory rejects malformed configuration %j', (configuration) => {
    expect(() => Reflect.apply(createPolicy, undefined, [configuration])).toThrow()
  },
)
