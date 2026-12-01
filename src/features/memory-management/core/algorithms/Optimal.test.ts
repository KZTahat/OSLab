import { expect, it } from 'vitest'
import { Optimal } from './Optimal'
import { access, run } from './test-helpers'

it('Optimal selects the farthest next use, with suffix index zero meaning the very next access', () => {
  const policy = new Optimal(3)
  run(policy, [1, 2, 3])
  const result = policy.access({ pageId: 4 }, { futureReferences: [{ pageId: 1 }, { pageId: 3 }, { pageId: 2 }] })

  expect(result).toMatchObject({ evicted: { pageId: 2 }, decision: { reason: { kind: 'farthest-future', nextUse: 2, fifoTieBreak: false } } })
  expect(result.events.filter((event) => event.type === 'future-evaluated')).toEqual([
    { type: 'future-evaluated', pageId: 1, nextUse: 0 },
    { type: 'future-evaluated', pageId: 2, nextUse: 2 },
    { type: 'future-evaluated', pageId: 3, nextUse: 1 },
  ])
})

it('Optimal chooses a never-used-again page before any finite next use', () => {
  const policy = new Optimal(3)
  run(policy, [1, 2, 3])

  expect(policy.access({ pageId: 4 }, { futureReferences: [{ pageId: 1 }, { pageId: 3 }] })).toMatchObject({
    evicted: { pageId: 2 }, decision: { reason: { nextUse: null, fifoTieBreak: false } },
  })
})

it('Optimal uses FIFO for multiple never-again pages, including the final reference', () => {
  const policy = new Optimal(3)
  run(policy, [1, 2, 3, 1])

  expect(access(policy, 4)).toMatchObject({ evicted: { pageId: 1 }, decision: { reason: { nextUse: null, fifoTieBreak: true } } })
})

it.each([undefined, null, {}, { futureReferences: null }, { futureReferences: '1,2' }, { futureReferences: [{ pageId: -1 }] }, { futureReferences: [{ pageId: 1, operation: 'invalid' }] }, { futureReferences: Array(1) }])(
  'Optimal rejects missing or invalid context %j before changing state on a hit or fault', (context) => {
    const policy = new Optimal(2)
    run(policy, [1, 2])
    const before = policy.snapshot()

    for (const pageId of [1, 3]) {
      expect(() => Reflect.apply(policy.access, policy, [{ pageId }, context])).toThrow()
      expect(policy.snapshot()).toEqual(before)
    }
  },
)

it('Optimal requires explicit context even when memory is empty', () => {
  const policy = new Optimal(1)

  expect(() => policy.access({ pageId: 1 })).toThrow('complete suffix after the current access')
  expect(policy.snapshot().sequence).toBe(0)
})
