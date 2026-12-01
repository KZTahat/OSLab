import { expect, it } from 'vitest'
import { createPolicy } from './algorithmRegistry'
import { NRU, nruClass } from './NRU'
import { access, run } from './test-helpers'

it.each([
  [false, false, 0], [false, true, 1], [true, false, 2], [true, true, 3],
] as const)('NRU classifies R=%s M=%s as class %s', (referenced, modified, expected) => {
  expect(nruClass({ referenced, modified })).toBe(expected)
})

it('NRU exposes all four classes and selects class 0 before class 1', () => {
  const policy = new NRU(4)
  access(policy, 1)
  access(policy, 2, 'write')
  access(policy, 3)
  access(policy, 4, 'write')
  access(policy, 3)
  access(policy, 4)
  expect(policy.getMetadata()).toMatchObject({ classes: [
    { pageId: 1, class: 0 }, { pageId: 2, class: 1 }, { pageId: 3, class: 2 }, { pageId: 4, class: 3 },
  ] })
  expect(access(policy, 5)).toMatchObject({ evicted: { pageId: 1 }, decision: { reason: { class: 0, fifoTieBreak: false } } })
  expect(access(policy, 6)).toMatchObject({ evicted: { pageId: 2 }, writeBackRequired: true, decision: { reason: { class: 1 } } })
})

it('NRU chooses class 2 before class 3 and breaks class 3 ties by FIFO', () => {
  const policy = new NRU(2, { resetInterval: 100 })
  access(policy, 1, 'write')
  access(policy, 2)
  expect(access(policy, 3, 'write')).toMatchObject({ evicted: { pageId: 2 }, decision: { reason: { class: 2 } } })
  access(policy, 1)
  expect(access(policy, 4)).toMatchObject({ evicted: { pageId: 1 }, decision: { reason: { class: 3, fifoTieBreak: true } } })
})

it('NRU resets before the next access after each full interval and preserves dirty bits', () => {
  const policy = new NRU(3)
  access(policy, 1, 'write')
  run(policy, [2, 1, 2])
  expect(policy.getMetadata()).toMatchObject({ resetInterval: 4, nextResetBefore: 5 })
  expect(policy.getResidentPages().every((page) => page.referenced)).toBe(true)
  const result = access(policy, 2)

  expect(result.events.slice(0, 3)).toEqual([
    { type: 'reference-reset', beforeSequence: 5 },
    { type: 'reference-cleared', pageId: 1, cause: 'periodic-reset' },
    { type: 'reference-cleared', pageId: 2, cause: 'periodic-reset' },
  ])
  expect(policy.getResidentPages()).toMatchObject([
    { pageId: 1, referenced: false, modified: true }, { pageId: 2, referenced: true, modified: false },
  ])
  expect(policy.getMetadata()).toMatchObject({ nextResetBefore: 9 })
  run(policy, [2, 2, 2])
  expect(access(policy, 1).events[0]).toEqual({ type: 'reference-reset', beforeSequence: 9 })
})

it('NRU supports interval one, retains configuration on reset, and factory configuration', () => {
  const policy = createPolicy({ algorithm: 'nru', capacity: 2, options: { resetInterval: 1 } })
  expect(access(policy, 1).events.some((event) => event.type === 'reference-reset')).toBe(false)
  expect(access(policy, 2).events[0]).toEqual({ type: 'reference-reset', beforeSequence: 2 })
  expect(access(policy, 3)).toMatchObject({ evicted: { pageId: 1 }, decision: { reason: { class: 0, fifoTieBreak: true } } })
  policy.reset()
  expect(policy.getMetadata()).toMatchObject({ resetInterval: 1, nextResetBefore: 2 })
})

it.each([0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('NRU rejects invalid reset interval %s', (resetInterval) => {
  expect(() => new NRU(2, { resetInterval })).toThrow(RangeError)
})

it('NRU FIFO tie-breaking ignores recency within a class', () => {
  const policy = new NRU(3)
  run(policy, [1, 2, 3, 1, 4, 2])

  expect(access(policy, 5)).toMatchObject({ evicted: { pageId: 3 }, decision: { reason: { class: 0 } } })
})

it.each([null, 4, [], { interval: 4 }, { resetInterval: null }, { resetInterval: '4' }])('NRU rejects malformed configuration %j', (configuration) => {
  expect(() => Reflect.construct(NRU, [2, configuration])).toThrow()
})
