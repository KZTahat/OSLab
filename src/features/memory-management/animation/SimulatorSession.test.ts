import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SimulatorSession } from './SimulatorSession'
import type { SimulationConfiguration } from '../core/engine/SimulationState'

const configuration: SimulationConfiguration = {
  algorithm: 'clock',
  capacity: 2,
  mode: 'sequence',
  references: [1, 2, 3, 1].map((pageId) => ({ pageId })),
}

function setup(config = configuration) {
  const session = new SimulatorSession(config)
  const disconnect = session.connect()
  session.setSpeed(10)

  return { session, disconnect }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('presentation session', () => {
  it('has stable cached snapshots until an observable transition', () => {
    const { session, disconnect } = setup()
    expect(session.getSnapshot()).toBe(session.getSnapshot())
    expect(session.getSnapshot().simulation).toBe(session.engine.snapshot())
    disconnect()
  })

  it('presents every real event in exact order and then settles', () => {
    const { session, disconnect } = setup()
    session.next()
    const step = session.engine.getStep(1)
    const indexes: number[] = []
    while (session.getSnapshot().presentation) {
      const presentation = session.getSnapshot().presentation
      if (presentation && presentation.eventIndex < step.result.events.length) {
        indexes.push(presentation.eventIndex)
        expect(presentation.step).toBe(step)
      }
      vi.advanceTimersByTime(10)
    }
    expect(indexes).toEqual(step.result.events.map((_, index) => index))
    expect(session.getSnapshot().simulation.policy).toBe(step.after)
    disconnect()
  })

  it('prevents duplicate steps during presentation and automatic playback', () => {
    const { session, disconnect } = setup()
    session.next()
    session.next()
    session.togglePlayback()
    expect(session.engine.snapshot().liveStepNumber).toBe(1)
    vi.runAllTimers()
    session.togglePlayback()
    session.next()
    expect(session.engine.snapshot().liveStepNumber).toBe(1)
    disconnect()
  })

  it('gates the playback controller until every event has completed', () => {
    const { session, disconnect } = setup()
    session.togglePlayback()
    vi.advanceTimersByTime(10)
    const events = session.engine.getStep(1).result.events.length
    vi.advanceTimersByTime(events * 10 - 1)
    expect(session.engine.snapshot().liveStepNumber).toBe(1)
    vi.advanceTimersByTime(1)
    expect(session.getSnapshot().presentation?.eventIndex).toBe(events)
    vi.advanceTimersByTime(300)
    expect(session.getSnapshot().presentation).toBeNull()
    expect(session.engine.snapshot().liveStepNumber).toBe(1)
    vi.advanceTimersByTime(10)
    expect(session.engine.snapshot().liveStepNumber).toBe(2)
    vi.runAllTimers()
    expect(session.engine.snapshot().status).toBe('completed')
    expect(session.engine.snapshot().liveStepNumber).toBe(4)
    expect(vi.getTimerCount()).toBe(0)
    disconnect()
  })

  it('pause finishes the current presentation but prevents another access; resume continues', () => {
    const { session, disconnect } = setup()
    session.togglePlayback()
    vi.advanceTimersByTime(10)
    session.togglePlayback()
    vi.runAllTimers()
    expect(session.engine.snapshot().liveStepNumber).toBe(1)
    expect(session.getSnapshot().presentation).toBeNull()
    session.togglePlayback()
    vi.runAllTimers()
    expect(session.engine.snapshot().liveStepNumber).toBe(4)
    disconnect()
  })

  it.each(['reset', 'configure', 'disconnect'] as const)(
    'cancels animation and playback on %s',
    (action) => {
      const { session, disconnect } = setup()
      session.togglePlayback()
      vi.advanceTimersByTime(10)
      if (action === 'reset') session.reset()
      if (action === 'configure') session.configure({ ...configuration, algorithm: 'fifo' })
      if (action === 'disconnect') disconnect()
      const snapshot = session.getSnapshot()
      vi.runAllTimers()
      expect(session.getSnapshot()).toBe(snapshot)
      expect(snapshot.presentation).toBeNull()
      expect(vi.getTimerCount()).toBe(0)
      if (action !== 'disconnect') {
        expect(snapshot.simulation.liveStepNumber).toBe(0)
        disconnect()
      }
    },
  )

  it.each(['reset', 'configure', 'disconnect'] as const)(
    'ignores a stale animation callback delivered after %s',
    (action) => {
      const { session, disconnect } = setup()
      const timer = vi.spyOn(globalThis, 'setTimeout')
      session.next()
      const callback = timer.mock.calls[0]?.[0]

      if (action === 'reset') session.reset()
      if (action === 'configure') session.configure({ ...configuration, algorithm: 'fifo' })
      if (action === 'disconnect') disconnect()
      const settled = session.getSnapshot()

      // Simulate a scheduler delivering work even after its timer was cancelled.
      if (typeof callback === 'function') callback()
      expect(session.getSnapshot()).toBe(settled)
      expect(vi.getTimerCount()).toBe(0)
      timer.mockRestore()
      if (action !== 'disconnect') disconnect()
    },
  )

  it('can reconnect after Strict Mode cleanup without duplicate playback owners', () => {
    const { session, disconnect } = setup()
    disconnect()
    const finalDisconnect = session.connect()
    session.togglePlayback()
    vi.runAllTimers()
    expect(session.engine.snapshot().liveStepNumber).toBe(4)
    finalDisconnect()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('historical navigation never executes or replays a policy', () => {
    const { session, disconnect } = setup()
    session.setReducedMotion(true)
    session.next()
    session.next()
    const latest = session.engine.getLatestStep()
    session.inspect(0)
    session.next()
    expect(session.engine.snapshot().historyPosition).toBe(1)
    expect(session.engine.getLatestStep()).toBe(latest)
    expect(session.getSnapshot().presentation).toBeNull()
    session.inspect(2)
    expect(session.engine.snapshot().policy).toBe(latest?.after)
    disconnect()
  })

  it('reduced motion settles immediately and preserves automatic execution', () => {
    const { session, disconnect } = setup()
    session.togglePlayback()
    vi.advanceTimersByTime(10)
    session.setReducedMotion(true)
    expect(session.getSnapshot().presentation).toBeNull()
    vi.advanceTimersByTime(30)
    expect(session.engine.snapshot().liveStepNumber).toBe(4)
    disconnect()
  })

  it('manual duplicate submission is locked until presentation ends', () => {
    const { session, disconnect } = setup({ algorithm: 'fifo', capacity: 1, mode: 'manual' })
    session.access({ pageId: 1, operation: 'write' })
    session.access({ pageId: 1, operation: 'write' })
    expect(session.engine.snapshot().statistics.totalReferences).toBe(1)
    vi.runAllTimers()
    session.access({ pageId: 2 })
    expect(session.engine.snapshot().statistics.diskWriteBacks).toBe(1)
    disconnect()
  })

  it('unsubscribes observers without affecting other consumers', () => {
    const { session, disconnect } = setup()
    const listener = vi.fn()
    const unsubscribe = session.subscribe(listener)
    session.next()
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    vi.runAllTimers()
    expect(listener).toHaveBeenCalledTimes(1)
    disconnect()
  })

  it('reports errors without replacing the committed simulation', () => {
    const { session, disconnect } = setup()
    const policy = session.engine.snapshot().policy
    session.perform(() => {
      throw new Error('Reset required')
    })
    expect(session.getSnapshot().error).toBe('Reset required')
    expect(session.engine.snapshot().policy).toBe(policy)
    disconnect()
  })

  it('speed changes while presenting retain a single gated playback callback', () => {
    const { session, disconnect } = setup()
    session.togglePlayback()
    vi.advanceTimersByTime(10)
    session.setSpeed(20)
    session.setSpeed(5)
    vi.runAllTimers()
    expect(session.engine.snapshot().liveStepNumber).toBe(4)
    expect(vi.getTimerCount()).toBe(0)
    disconnect()
  })
})
