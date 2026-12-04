import { afterEach, expect, it, vi } from 'vitest'
import { algorithmRegistry } from '../algorithms/algorithmRegistry'
import { FIFO } from '../algorithms/FIFO'
import { Optimal } from '../algorithms/Optimal'
import type { PageReference } from '../models/Page'
import { SimulationEngine } from './SimulationEngine'
import { SimulationError } from './SimulationError'
import type { SimulationConfiguration } from './SimulationState'

function sequence(algorithm: SimulationConfiguration['algorithm'] = 'fifo', references = [1, 2, 1, 3]) {

  return new SimulationEngine({ algorithm, capacity: 2, mode: 'sequence', references: references.map((pageId) => ({ pageId })) })
}

afterEach(() => { vi.restoreAllMocks() })

it('starts idle with zero statistics and no available execution', () => {
  const engine = new SimulationEngine()
  expect(engine.snapshot()).toMatchObject({ status: 'idle', policy: null, configuration: null, historyPosition: 0 })
  expect(Object.values(engine.getStatistics()).every((value) => value === 0)).toBe(true)
  expect(engine.getCapabilities()).toMatchObject({ canRun: false, canReset: false, canAcceptManual: false })
  expect(() => engine.next()).toThrow(SimulationError)
  expect(() => engine.reset()).toThrow(SimulationError)
})

it.each(algorithmRegistry)('initializes $id with empty frames and independent state', ({ id }) => {
  const engine = sequence(id)
  const other = sequence(id)
  expect(engine.getInitialState()?.frames.map((frame) => frame.page)).toEqual([null, null])
  expect(engine.snapshot()).toMatchObject({ status: 'ready', totalReferences: 4, referencePosition: 0 })
  engine.next()
  expect(other.getHistory()).toEqual([])
  expect(other.getInitialState()?.sequence).toBe(0)
})

it.each([
  null, { algorithm: 'unknown' }, { capacity: 0 }, { capacity: -1 }, { capacity: 1.5 },
  { capacity: Infinity }, { capacity: 0x100000000 }, { mode: 'unknown' }, { mode: 'manual', algorithm: 'optimal' },
  { references: undefined }, { references: [null] }, { references: [{ pageId: -1 }] },
  { references: [{ pageId: 1, operation: 'execute' }] }, { options: {} },
  { algorithm: 'nru', options: { resetInterval: 0 } }, { algorithm: 'nru', options: { resetInterval: 1.5 } },
  { algorithm: 'nru', options: { unknown: 1 } }, { algorithm: 'nru', options: null },
  { playbackIntervalMs: 0 }, { playbackIntervalMs: NaN }, { playbackIntervalMs: 0x80000000 }, { extra: true },
])('validates configuration before changing a running session: %j', (patch) => {
  const engine = sequence()
  engine.next()
  const before = engine.snapshot()
  // Deliberate runtime-boundary misuse exercises inputs from untyped consumers/forms.
  const configuration = patch === null ? null : { algorithm: 'fifo', capacity: 2, mode: 'sequence', references: [], ...patch }
  expect(() => engine.configure(configuration as SimulationConfiguration)).toThrow(SimulationError)
  expect(engine.snapshot()).toBe(before)
})

it('copies arrays, references, and NRU options without freezing caller data', () => {
  const references = [{ pageId: 1 }]
  const options = { resetInterval: 1 }
  const engine = new SimulationEngine({ algorithm: 'nru', capacity: 2, mode: 'sequence', references, options })
  references[0].pageId = 99
  references.push({ pageId: 8 })
  options.resetInterval = 8
  expect(engine.next().result.reference.pageId).toBe(1)
  expect(engine.snapshot().policy?.metadata).toMatchObject({ resetInterval: 1 })
  expect(engine.snapshot().totalReferences).toBe(1)
})

it('makes exactly one access per step and preserves physical frames and LRU node identities', () => {
  const engine = sequence('lru')
  const first = engine.next()
  expect(first).toMatchObject({ stepNumber: 1, referenceIndex: 0, before: { sequence: 0 }, after: { sequence: 1 } })
  engine.next()
  const hit = engine.next()
  expect(hit.result.kind).toBe('hit')
  expect(hit.after.nodes.map((node) => node.pageId)).toEqual([2, 1])
  expect(hit.after.nodes[1].nodeId).toBe(first.after.nodes[0].nodeId)
  expect(hit.after.frames.map((frame) => frame.page?.pageId)).toEqual([1, 2])
  expect(hit.after.residentPages[1]).toMatchObject({ frequency: 2, lastAccessAt: 3 })
  const last = engine.next()
  expect(last.result).toMatchObject({ replacement: true, evicted: { pageId: 2, frameIndex: 1 } })
  expect(engine.snapshot()).toMatchObject({ status: 'completed', referencePosition: 4, hasMoreReferences: false })
  const completed = engine.snapshot()
  expect(() => engine.next()).toThrow(SimulationError)
  expect(engine.snapshot()).toBe(completed)
  expect(engine.runAll()).toEqual([])
})

it('uses one policy access per successful reference, and none for history or rejected operations', () => {
  const access = vi.spyOn(FIFO.prototype, 'access')
  const engine = sequence()
  engine.runAll()
  engine.goToStep(1)
  expect(() => engine.next()).toThrow()
  expect(() => engine.runAll()).toThrow()
  engine.nextHistory()
  engine.returnToLatest()
  expect(access).toHaveBeenCalledTimes(4)
})

it('supports manual reads, writes, replacements, validation and reset/reuse', () => {
  const engine = new SimulationEngine({ algorithm: 'fifo', capacity: 1, mode: 'manual' })
  engine.access({ pageId: 1, operation: 'write' })
  expect(engine.access({ pageId: 1 }).after.frames[0].page?.modified).toBe(true)
  const last = engine.access({ pageId: 2 })
  expect(last).toMatchObject({ referenceIndex: null, result: { writeBackRequired: true } })
  expect(engine.getStatistics()).toMatchObject({ totalReferences: 3, pageHits: 1, pageFaults: 2, replacements: 1, readAccesses: 2, writeAccesses: 1, dirtyEvictions: 1, diskWriteBacks: 1, diskReads: 2 })
  const before = engine.snapshot()

  for (const reference of [{ pageId: -1 }, { pageId: 1.5 }, { pageId: 2, operation: 'bad' }, null]) {
    expect(() => engine.access(reference as PageReference)).toThrow(SimulationError)
    expect(engine.snapshot()).toBe(before)
  }

  expect(() => engine.next()).toThrow()
  expect(() => engine.runAll()).toThrow()
  expect(() => engine.loadReferences([])).toThrow()
  engine.goToStep(1)
  expect(() => engine.access({ pageId: 9 })).toThrow()
  engine.reset()
  expect(engine.access({ pageId: 1 }).result.kind).toBe('fault')
  expect(engine.getHistory()).toHaveLength(1)
})

it('invalidates incompatible state on algorithm, capacity, mode, options and sequence changes', () => {
  const engine = sequence()
  engine.runAll()
  engine.configure({ algorithm: 'nru', capacity: 3, options: { resetInterval: 1 }, mode: 'manual' })
  expect(engine.getHistory()).toEqual([])
  expect(engine.getStatistics().totalReferences).toBe(0)
  expect(engine.snapshot()).toMatchObject({ mode: 'manual', sessionId: 2, policy: { capacity: 3 } })
  engine.access({ pageId: 1, operation: 'write' })
  const second = engine.access({ pageId: 2 })
  expect(second.result.events[0]).toEqual({ type: 'reference-reset', beforeSequence: 2 })
  expect(second.after.residentPages[0]).toMatchObject({ referenced: false, modified: true })
  engine.configure({ algorithm: 'lru', capacity: 1, mode: 'sequence', references: [] })
  expect(engine.snapshot().status).toBe('completed')
  engine.loadReferences([{ pageId: 9 }])
  expect(engine.snapshot().status).toBe('ready')
  expect(engine.next().result.reference.pageId).toBe(9)
})

it('exposes detached frozen snapshots and shared immutable neighboring history boundaries', () => {
  const engine = sequence()
  const initial = engine.snapshot()
  const first = engine.next()
  const snapshot = engine.snapshot()
  const serialized = JSON.stringify({ initial, first, snapshot })
  const second = engine.next()
  expect(second.before).toBe(first.after)
  expect(Reflect.set(first.after.frames[0].page ?? {}, 'pageId', 55)).toBe(false)
  expect(Reflect.set(first.result.events, '0', null)).toBe(false)
  expect(Reflect.set(snapshot.configuration ?? {}, 'capacity', 99)).toBe(false)
  engine.restart()
  expect(JSON.stringify({ initial, first, snapshot })).toBe(serialized)
  expect(engine.snapshot()).toBe(engine.snapshot())
})

it('inspects history without altering live statistics or policy execution', () => {
  const engine = sequence('lru', [1, 2, 1, 3, 4])
  engine.next()
  engine.next()
  engine.next()
  engine.previousHistory()
  expect(engine.snapshot()).toMatchObject({ historyPosition: 2, liveStepNumber: 3, referencePosition: 3, statistics: { totalReferences: 2 } })
  expect(engine.getStatistics().totalReferences).toBe(3)
  expect(engine.getCapabilities()).toMatchObject({ canExecuteNext: false, canRun: false, canPrevious: true, canNextHistory: true, isReviewingHistory: true })
  engine.returnToInitial()
  expect(engine.snapshot().policy).toBe(engine.getInitialState())
  expect(engine.snapshot().statistics.totalReferences).toBe(0)
  engine.nextHistory()
  expect(engine.snapshot().inspectedStep).toBe(engine.getStep(1))
  engine.returnToLatest()
  expect(engine.next().result).toMatchObject({ evicted: { pageId: 2 } })
  expect(engine.getHistory()).toHaveLength(4)
})

it.each([-1, 1.5, NaN, Infinity, 5])('rejects invalid history indexes without modifying state: %s', (index) => {
  const engine = sequence()
  engine.next()
  const before = engine.snapshot()
  expect(() => engine.goToStep(index)).toThrow(SimulationError)
  expect(() => engine.getStep(index)).toThrow(SimulationError)
  expect(engine.snapshot()).toBe(before)
})

it('passes complete ordered read/write suffixes on every Optimal access, including final []', () => {
  const access = vi.spyOn(Optimal.prototype, 'access')
  const references: PageReference[] = [{ pageId: 7 }, { pageId: 0, operation: 'write' }, { pageId: 1 }, { pageId: 2 }, { pageId: 0 }, { pageId: 3, operation: 'write' }]
  const engine = new SimulationEngine({ algorithm: 'optimal', capacity: 3, mode: 'sequence', references })
  engine.runAll()
  const normalized = references.map((reference) => ({ ...reference, operation: reference.operation ?? 'read' }))

  normalized.forEach((reference, index) => {
    expect(access).toHaveBeenNthCalledWith(index + 1, reference, { futureReferences: normalized.slice(index + 1) })
  })

  expect(engine.getCapabilities().requiresSequence).toBe(true)
  expect(() => engine.access({ pageId: 1 })).toThrow()
  const original = engine.getHistory()
  engine.restart()
  engine.runAll()
  expect(engine.getHistory()).toEqual(original)
})

it('publishes coherent updates, isolates errors and disallows reentrant mutations', () => {
  const engine = sequence()
  const errors = vi.fn()
  const listener = vi.fn(() => { engine.next() })
  engine.subscribe(listener, errors)
  const snapshots = vi.fn()
  const unsubscribe = engine.subscribe(snapshots)
  engine.subscribe(snapshots)
  engine.next()
  expect(snapshots).toHaveBeenCalledTimes(1)
  expect(errors.mock.calls[0][0]).toMatchObject({ code: 'reentrant-update' })
  expect(snapshots.mock.calls[0][0]).toMatchObject({ historyPosition: 1, statistics: { totalReferences: 1 } })
  engine.returnToInitial()
  engine.returnToInitial()
  expect(snapshots).toHaveBeenCalledTimes(2)
  engine.reset()
  engine.configure({ algorithm: 'fifo', capacity: 1, mode: 'manual' })
  expect(snapshots).toHaveBeenCalledTimes(4)
  unsubscribe()
  engine.access({ pageId: 9 })
  expect(snapshots).toHaveBeenCalledTimes(4)
  engine.dispose()
  engine.dispose()
  expect(() => engine.reset()).toThrow(SimulationError)
  expect(() => engine.subscribe(() => {})).toThrow(SimulationError)
})

it('isolates throwing error reporters and marks unexpected policy failures without claiming rollback', () => {
  const engine = sequence()
  engine.subscribe(() => { throw new Error('observer') }, () => { throw new Error('reporter') })
  const observer = vi.fn()
  engine.subscribe(observer)
  const access = vi.spyOn(FIFO.prototype, 'access').mockImplementationOnce(() => { throw new Error('internal invariant') })
  expect(() => engine.next()).toThrow('State was not rolled back')
  expect(engine.snapshot()).toMatchObject({ status: 'failed', historyPosition: 0, policy: { sequence: 0 } })
  expect(engine.getCapabilities()).toMatchObject({ canExecuteNext: false, canReset: true })
  expect(observer).toHaveBeenCalledTimes(1)
  access.mockRestore()
  engine.reset()
  expect(engine.next().result.kind).toBe('fault')
})

it.each(algorithmRegistry.filter((entry) => entry.id !== 'optimal'))('supports accumulated manual execution with $id', ({ id }) => {
  if (id === 'optimal') {
    throw new Error('Optimal is excluded from manual cases')
  }

  const engine = new SimulationEngine({ algorithm: id, capacity: 1, mode: 'manual' })
  engine.access({ pageId: 1, operation: 'write' })
  engine.access({ pageId: 1 })
  const step = engine.access({ pageId: 2 })
  expect(step.result).toMatchObject({ replacement: true, writeBackRequired: true, evicted: { pageId: 1 } })
  expect(engine.getStatistics()).toMatchObject({ totalReferences: 3, pageHits: 1, pageFaults: 2, diskWriteBacks: 1 })
  expect(engine.getCapabilities()).toMatchObject({ canAcceptManual: true, canRun: false, hasCompleted: false })
})

it('retains the last committed public view when a policy fails after mutating itself', () => {
  const engine = sequence()
  engine.next()
  const last = engine.getLatestStep()
  const originalAccess = FIFO.prototype.access
  const spy = vi.spyOn(FIFO.prototype, 'access').mockImplementationOnce(function (this: FIFO, reference, context) {
    originalAccess.call(this, reference, context)
    throw new Error('Failure after mutation')
  })
  expect(() => engine.next()).toThrow('not rolled back')
  expect(engine.snapshot().policy).toBe(last?.after)
  expect(engine.getHistory()).toHaveLength(1)
  expect(engine.getStatistics().totalReferences).toBe(1)
  expect(engine.getCapabilities().canPrevious).toBe(true)
  engine.returnToInitial()
  engine.returnToLatest()
  expect(() => engine.next()).toThrow()
  spy.mockRestore()
  engine.reset()
  engine.runAll()
  expect(engine.getStatistics().totalReferences).toBe(4)
})
