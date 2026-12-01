import { expect, it } from 'vitest'
import { LRU } from './LRU'
import { access, frames, order, run } from './test-helpers'

it('LRU moves the same node to MRU without moving its physical frame', () => {
  const policy = new LRU(3)
  run(policy, [1, 2, 3])
  const before = policy.getOrdering()[0]
  const hit = access(policy, 1)
  const after = policy.getOrdering()[2]

  expect(order(policy)).toEqual([2, 3, 1])
  expect(after.nodeId).toBe(before.nodeId)
  expect(after.frameIndex).toBe(before.frameIndex)
  expect(frames(policy)).toEqual([1, 2, 3])
  expect(hit.events).toContainEqual({ type: 'node-moved', before, after })
  expect(access(policy, 4)).toMatchObject({ evicted: { pageId: 2 }, decision: { reason: { kind: 'least-recent', lastAccessAt: 2 } } })
})

it('LRU does not emit a movement for an existing MRU hit', () => {
  const policy = new LRU(2)
  run(policy, [1, 2])

  expect(access(policy, 2).events.some((event) => event.type === 'node-moved')).toBe(false)
})
