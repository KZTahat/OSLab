import { expect, it } from 'vitest'
import { LFU } from './LFU'
import { access, run } from './test-helpers'

it('LFU counts resident accesses and uses FIFO among the minimum frequencies', () => {
  const policy = new LFU(3)
  run(policy, [1, 2, 3, 1])
  expect(policy.getResidentPages().map((page) => page.frequency)).toEqual([2, 1, 1])
  expect(policy.getMetadata()).toEqual({ kind: 'lfu', extremeFrequency: 1 })
  expect(access(policy, 4)).toMatchObject({ evicted: { pageId: 2 }, decision: { reason: { kind: 'lowest-frequency', frequency: 1, fifoTieBreak: true } } })
  expect(access(policy, 2)).toMatchObject({ evicted: { pageId: 3 }, loaded: { pageId: 2, frequency: 1 } })
  expect(access(policy, 5)).toMatchObject({ evicted: { pageId: 4 } })
})

it('LFU reports a unique minimum without a tie', () => {
  const policy = new LFU(2)
  run(policy, [1, 2, 1])

  expect(access(policy, 3)).toMatchObject({ decision: { reason: { fifoTieBreak: false } } })
})

it('LFU breaks equal nontrivial counts by load order and discards an evicted counter', () => {
  const policy = new LFU(2)
  run(policy, [1, 2, 2, 1])
  expect(access(policy, 3)).toMatchObject({
    evicted: { pageId: 1, frequency: 2 },
    decision: { reason: { frequency: 2, fifoTieBreak: true } },
  })
  expect(access(policy, 1)).toMatchObject({
    evicted: { pageId: 3 }, loaded: { pageId: 1, frequency: 1 },
  })
})
