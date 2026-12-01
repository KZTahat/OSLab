import { expect, it } from 'vitest'
import { FIFO } from './FIFO'
import { access, order, run } from './test-helpers'

it('FIFO retains arrival order on hits and evicts the original head', () => {
  const policy = new FIFO(3)
  run(policy, [1, 2, 3])
  const nodes = policy.getOrdering()
  access(policy, 1)
  expect(policy.getOrdering()).toEqual(nodes)
  const result = access(policy, 4)

  expect(order(policy)).toEqual([2, 3, 4])
  expect(result).toMatchObject({ evicted: { pageId: 1 }, decision: { reason: { kind: 'oldest-loaded', loadedAt: 1 } } })
  expect(result.events.map((event) => event.type)).toEqual([
    'accessed', 'fault', 'victim-selected', 'evicted', 'node-removed', 'node-inserted', 'loaded',
  ])
  expect(result.events).toContainEqual({ type: 'node-removed', node: nodes[0] })
})
