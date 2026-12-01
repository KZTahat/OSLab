import { expect, it } from 'vitest'
import { SecondChance } from './SecondChance'
import { access, expectInvariants, frames, order, run } from './test-helpers'

it('Second Chance rotates all referenced candidates, preserves residency metadata, and terminates', () => {
  const policy = new SecondChance(3)
  run(policy, [1, 2, 3])
  const before = policy.getResidentPages()
  const result = access(policy, 4)

  expect(result.events.filter((event) => event.type === 'candidate-inspected').map((event) => [event.pageId, event.referenced])).toEqual([
    [1, true], [2, true], [3, true], [1, false],
  ])
  expect(result.events.filter((event) => event.type === 'second-chance').map((event) => event.pageId)).toEqual([1, 2, 3])
  expect(result).toMatchObject({ evicted: { pageId: 1, referenced: false } })
  expect(order(policy)).toEqual([2, 3, 4])
  expect(frames(policy)).toEqual([4, 2, 3])
  expect(policy.getResidentPages()[0]).toEqual({ ...before[1], referenced: false })
  expect(result.events.filter((event) => event.type === 'loaded')).toHaveLength(1)
  expectInvariants(policy)
})

it('Second Chance skips a re-referenced page and evicts the next zero-bit candidate', () => {
  const policy = new SecondChance(3)
  run(policy, [1, 2, 3, 1, 4, 2])
  const result = access(policy, 5)

  expect(result.events.filter((event) => event.type === 'candidate-inspected').map((event) => [event.pageId, event.referenced])).toEqual([[2, true], [3, false]])
  expect(order(policy)).toEqual([4, 2, 5])
  expect(frames(policy)).toEqual([4, 2, 5])
})

it('Second Chance immediately selects the head when all bits are zero', () => {
  class ZeroBitFixture extends SecondChance {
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
  expect(result.events.some((event) => event.type === 'second-chance')).toBe(false)
})
