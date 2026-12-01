import { expect, it } from 'vitest'
import { Clock } from './Clock'
import { access, expectInvariants, frames, run } from './test-helpers'

it('Clock keeps the oldest hand during partial filling and does not advance on a hit', () => {
  const policy = new Clock(3)
  expect(policy.getMetadata()).toEqual({ kind: 'clock', handNodeId: null })
  access(policy, 1)
  const first = policy.getMetadata()
  access(policy, 2)
  access(policy, 1)
  expect(policy.getMetadata()).toEqual(first)
  expectInvariants(policy)
})

it('Clock clears one full lap, reuses the victim node and frame, and advances past replacement', () => {
  const policy = new Clock(3)
  run(policy, [1, 2, 3])
  const nodes = policy.getOrdering()
  const result = access(policy, 4)

  expect(result.events.filter((event) => event.type === 'candidate-inspected').map((event) => [event.pageId, event.referenced])).toEqual([
    [1, true], [2, true], [3, true], [1, false],
  ])
  expect(policy.getOrdering().map((node) => node.nodeId)).toEqual(nodes.map((node) => node.nodeId))
  expect(frames(policy)).toEqual([4, 2, 3])
  expect(policy.getMetadata()).toEqual({ kind: 'clock', handNodeId: nodes[1].nodeId })
  expect(result.events.filter((event) => event.type === 'hand-advanced').map((event) => [event.before, event.after])).toEqual([
    [nodes[0].nodeId, nodes[1].nodeId], [nodes[1].nodeId, nodes[2].nodeId],
    [nodes[2].nodeId, nodes[0].nodeId], [nodes[0].nodeId, nodes[1].nodeId],
  ])
  expect(result.events).toContainEqual({ type: 'node-reused', before: nodes[0], after: { ...nodes[0], pageId: 4 } })
  expectInvariants(policy)
})

it('Clock wraps the hand after replacing the last frame, then clears another lap', () => {
  const policy = new Clock(3)
  run(policy, [1, 2, 3, 4, 5, 6])
  const nodes = policy.getOrdering()
  expect(policy.getMetadata()).toEqual({ kind: 'clock', handNodeId: nodes[0].nodeId })
  expect(access(policy, 7)).toMatchObject({ evicted: { pageId: 4 } })
  expectInvariants(policy)
})

it('Clock immediately replaces an unreferenced hand without clearing other bits', () => {
  class ZeroBitFixture extends Clock {
    clearBits(): void {
      for (const node of this.list.traverse()) {
        node.value.page.referenced = false
      }
    }
  }

  const policy = new ZeroBitFixture(2)
  run(policy, [1, 2])
  policy.clearBits()
  const result = access(policy, 3)

  expect(result).toMatchObject({ evicted: { pageId: 1 } })
  expect(result.events.filter((event) => event.type === 'candidate-inspected')).toHaveLength(1)
  expect(result.events.some((event) => event.type === 'reference-cleared')).toBe(false)
})
