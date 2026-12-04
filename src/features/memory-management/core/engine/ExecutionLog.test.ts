import { expect, it } from 'vitest'
import { createExecutionLog, formatExecutionLog } from './ExecutionLog'
import { SimulationEngine } from './SimulationEngine'

it('derives outcome and detailed logs with victim, page, frame, reason and write-back facts', () => {
  const engine = new SimulationEngine({ algorithm: 'lru', capacity: 1, mode: 'manual' })
  const load = engine.access({ pageId: 7, operation: 'write' })
  expect(formatExecutionLog(createExecutionLog(load)[0])).toBe('Step 1: Page 7 was loaded into empty frame 0.')
  const hit = engine.access({ pageId: 7 })
  expect(formatExecutionLog(createExecutionLog(hit)[0])).toBe('Step 2: Page 7 was found in memory.')
  const replacement = engine.access({ pageId: 0 })
  const logs = createExecutionLog(replacement, true)
  expect(logs[0]).toMatchObject({ level: 'outcome', stepNumber: 3, algorithm: 'lru', pageId: 0, relatedPageId: 7, frameIndex: 0 })
  expect(formatExecutionLog(logs[0])).toContain('least-recent')
  expect(logs.slice(1).map((entry) => entry.level === 'detail' ? entry.event : null)).toEqual(replacement.result.events)
  const writeBack = logs.find((entry) => entry.level === 'detail' && entry.event.type === 'write-back-required')
  expect(writeBack).toMatchObject({ pageId: 7, frameIndex: 0 })

  if (writeBack === undefined) {
    throw new Error('Expected write-back log')
  }

  expect(formatExecutionLog(writeBack)).toContain('Dirty page 7 required a simulated write-back')
})

it.each(['clock', 'second-chance', 'nru'] as const)('retains ordered multiple internal events and immutable history for %s', (algorithm) => {
  const engine = new SimulationEngine({ algorithm, capacity: 3, mode: 'sequence', references: [1, 2, 3, 4, 5].map((pageId) => ({ pageId })) })
  engine.next()
  engine.next()
  engine.next()
  const step = engine.next()
  const log = createExecutionLog(step, true)
  expect(log).toHaveLength(step.result.events.length + 1)
  log.slice(1).forEach((entry, eventIndex) => {
    expect(entry).toMatchObject({ level: 'detail', eventIndex, stepNumber: 4 })

    if (entry.level === 'detail') {
      expect(entry.event).toBe(step.result.events[eventIndex])
    }
  })

  if (algorithm === 'clock' || algorithm === 'second-chance') {
    expect(step.result.events.filter((event) => event.type === 'candidate-inspected')).toHaveLength(4)
    expect(step.result.events.filter((event) => event.type === 'reference-cleared')).toHaveLength(3)
  }

  if (algorithm === 'second-chance') {
    expect(log.map(formatExecutionLog).filter((message) => message.includes('granted a second chance'))).toHaveLength(3)
  }

  const saved = JSON.stringify(log)
  engine.next()
  engine.reset()
  expect(JSON.stringify(log)).toBe(saved)
})
