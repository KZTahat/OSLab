import { expect, it } from 'vitest'
import { MFU } from './MFU'
import { access, run } from './test-helpers'

it('MFU evicts the maximum frequency and restarts frequency after reloading', () => {
  const policy = new MFU(3)
  run(policy, [1, 2, 3, 1])
  expect(policy.getMetadata()).toEqual({ kind: 'mfu', extremeFrequency: 2 })
  expect(access(policy, 4)).toMatchObject({ evicted: { pageId: 1 }, decision: { reason: { kind: 'highest-frequency', frequency: 2, fifoTieBreak: false } } })
  access(policy, 2)
  expect(access(policy, 5)).toMatchObject({ evicted: { pageId: 2 } })
  expect(access(policy, 1)).toMatchObject({ loaded: { frequency: 1 } })
})

it('MFU breaks equal maximum frequencies by earliest load, not last access', () => {
  const policy = new MFU(2)
  run(policy, [1, 2, 2, 1])

  expect(access(policy, 3)).toMatchObject({ evicted: { pageId: 1 }, decision: { reason: { fifoTieBreak: true, frequency: 2 } } })
})
