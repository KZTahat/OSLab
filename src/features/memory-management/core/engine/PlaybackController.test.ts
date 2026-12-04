import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { FIFO } from '../algorithms/FIFO'
import { PlaybackController } from './PlaybackController'
import type { PlaybackScheduler } from './PlaybackController'
import { SimulationEngine } from './SimulationEngine'

function setup() {
  const engine = new SimulationEngine({ algorithm: 'fifo', capacity: 2, mode: 'sequence', references: [1, 2, 1, 3].map((pageId) => ({ pageId })), playbackIntervalMs: 100 })
  const controller = new PlaybackController(engine)

  return { engine, controller }
}

beforeEach(() => { vi.useFakeTimers() })

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('starts once, processes one access per interval and stops on completion', () => {
  const { engine, controller } = setup()
  controller.start()
  controller.start()
  expect(engine.snapshot().status).toBe('running')
  expect(engine.getCapabilities()).toMatchObject({ canRun: false, canPause: true })
  expect(vi.getTimerCount()).toBe(1)
  vi.advanceTimersByTime(99)
  expect(engine.getHistory()).toHaveLength(0)
  vi.advanceTimersByTime(1)
  expect(engine.getHistory()).toHaveLength(1)
  expect(() => engine.goToStep(0)).toThrow('Pause')
  vi.advanceTimersByTime(300)
  expect(engine.snapshot().status).toBe('completed')
  expect(vi.getTimerCount()).toBe(0)
  expect(() => controller.resume()).toThrow()
  expect(() => controller.start()).toThrow()
  controller.dispose()
})

it('pauses, resumes and stops without losing progress or creating concurrent timers', () => {
  const { engine, controller } = setup()
  controller.start()
  vi.advanceTimersByTime(100)
  controller.pause()
  expect(engine.getCapabilities()).toMatchObject({ canPause: false, canResume: true })
  vi.advanceTimersByTime(1000)
  expect(engine.getHistory()).toHaveLength(1)
  controller.resume()
  vi.advanceTimersByTime(100)
  controller.stop()
  expect(engine.getHistory()).toHaveLength(2)
  expect(vi.getTimerCount()).toBe(0)
  controller.resume()
  engine.runAll()
  expect(vi.getTimerCount()).toBe(0)
  controller.dispose()
})

it('reschedules a complete interval from a speed change and validates before altering timers', () => {
  const { engine, controller } = setup()
  controller.start()
  vi.advanceTimersByTime(50)
  controller.setInterval(20)
  expect(controller.getInterval()).toBe(20)
  expect(vi.getTimerCount()).toBe(1)
  expect(() => controller.setInterval(0)).toThrow()
  expect(() => controller.setInterval(1.5)).toThrow()
  expect(() => controller.setInterval(Infinity)).toThrow()
  expect(() => controller.setInterval(0x80000000)).toThrow()
  expect(controller.getInterval()).toBe(20)
  vi.advanceTimersByTime(19)
  expect(engine.getHistory()).toHaveLength(0)
  vi.advanceTimersByTime(1)
  expect(engine.getHistory()).toHaveLength(1)
  controller.dispose()
})

it.each(['reset', 'restart', 'configure', 'loadReferences'] as const)('cancels pending playback on %s', (operation) => {
  const { engine, controller } = setup()
  controller.start()
  vi.advanceTimersByTime(50)

  if (operation === 'configure') {
    engine.configure({ algorithm: 'lru', capacity: 1, mode: 'manual' })
  } else if (operation === 'loadReferences') {
    engine.loadReferences([{ pageId: 8 }])
  } else {
    engine[operation]()
  }

  vi.advanceTimersByTime(500)
  expect(engine.getHistory()).toHaveLength(0)
  expect(vi.getTimerCount()).toBe(0)
  controller.dispose()
})

it('leaves playback intact when new configuration validation fails', () => {
  const { engine, controller } = setup()
  controller.start()
  expect(() => engine.configure({ algorithm: 'fifo', capacity: -1, mode: 'manual' })).toThrow()
  expect(engine.snapshot().status).toBe('running')
  vi.advanceTimersByTime(100)
  expect(engine.getHistory()).toHaveLength(1)
  controller.dispose()
})

it('rejects duplicate controller ownership and safely disposes either owner', () => {
  const { engine, controller } = setup()
  expect(() => new PlaybackController(engine)).toThrow('already attached')
  controller.start()
  controller.dispose()
  controller.dispose()
  expect(engine.snapshot().status).toBe('paused')
  expect(vi.getTimerCount()).toBe(0)
  expect(() => controller.start()).toThrow('disposed')
  const replacement = new PlaybackController(engine)
  replacement.start()
  engine.dispose()
  expect(vi.getTimerCount()).toBe(0)
  expect(() => replacement.start()).toThrow('disposed')
  replacement.dispose()
})

it('ignores stale or duplicate callbacks even when scheduler cancellation is ineffective', () => {
  const callbacks: (() => void)[] = []
  const scheduler: PlaybackScheduler = {
    schedule(callback) {
      callbacks.push(callback)

      return () => {}
    },
  }
  const engine = new SimulationEngine({ algorithm: 'fifo', capacity: 1, mode: 'sequence', references: [{ pageId: 1 }, { pageId: 2 }] })
  const controller = new PlaybackController(engine, scheduler)
  controller.start()
  const old = callbacks[0]
  engine.reset()
  controller.start()
  old()
  expect(engine.getHistory()).toHaveLength(0)
  callbacks[1]()
  callbacks[1]()
  expect(engine.getHistory()).toHaveLength(1)
  controller.pause()
  callbacks[2]()
  expect(engine.getHistory()).toHaveLength(1)
  controller.resume()
  controller.dispose()
  callbacks.at(-1)?.()
  expect(engine.getHistory()).toHaveLength(1)
})

it('rejects playback for manual mode and history review', () => {
  const engine = new SimulationEngine({ algorithm: 'fifo', capacity: 1, mode: 'manual' })
  const controller = new PlaybackController(engine)
  expect(() => controller.start()).toThrow()
  engine.configure({ algorithm: 'fifo', capacity: 1, mode: 'sequence', references: [{ pageId: 1 }, { pageId: 2 }] })
  engine.next()
  engine.returnToInitial()
  expect(() => controller.start()).toThrow()
  engine.returnToLatest()
  controller.start()
  controller.dispose()
})

it('stops and exposes unexpected execution errors', () => {
  const { engine, controller } = setup()
  vi.spyOn(FIFO.prototype, 'access').mockImplementationOnce(() => { throw new Error('invariant') })
  controller.start()
  vi.advanceTimersByTime(100)
  expect(engine.snapshot().status).toBe('failed')
  expect(controller.getLastError()).toMatchObject({ code: 'policy-failure' })
  expect(vi.getTimerCount()).toBe(0)
  engine.reset()
  expect(controller.getLastError()).toBeNull()
  controller.dispose()
})
