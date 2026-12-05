// @vitest-environment jsdom
import { StrictMode } from 'react'
import { act, cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryManagementPage } from '../src/pages/memory-management/MemoryManagementPage'
import { useMemorySimulator } from '../src/features/memory-management/hooks/useMemorySimulator'
import { SimulationEngine } from '../src/features/memory-management/core/engine/SimulationEngine'
import {
  LinkedListVisualizer,
  PhysicalMemory,
} from '../src/features/memory-management/components/Visualizations'
import type { AlgorithmId } from '../src/features/memory-management/core/models/PolicySnapshot'

const motionPreference = vi.hoisted(() => ({ reduced: true }))

vi.mock('motion/react', async (importOriginal) => {
  const original = await importOriginal<typeof import('motion/react')>()

  return { ...original, useReducedMotion: () => motionPreference.reduced }
})

beforeEach(() => {
  vi.useFakeTimers()
  motionPreference.reduced = true
})

afterEach(() => {
  cleanup()
  vi.clearAllTimers()
  vi.useRealTimers()
})

function configure(reference: string, capacity = 3) {
  fireEvent.change(screen.getByLabelText('Reference string'), { target: { value: reference } })
  fireEvent.change(screen.getByLabelText('Memory frames'), { target: { value: String(capacity) } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply & reset' }))
}

function next(count = 1) {
  for (let index = 0; index < count; index += 1)
    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }))
}

function stat(name: string) {
  return document.querySelector(`[data-stat="${name}"]`)?.textContent
}

function memory() {
  return [...document.querySelectorAll('[data-frame]')].map(
    (frame) => frame.querySelector('strong')?.textContent,
  )
}

function nodes() {
  return [...document.querySelectorAll('[data-node-id]')].map((node) => ({
    id: node.getAttribute('data-node-id'),
    page: node.getAttribute('data-page-id'),
  }))
}

describe('React lifecycle', () => {
  it('keeps engine identity and cached snapshots through rerenders in Strict Mode', () => {
    const { result, rerender, unmount } = renderHook(() => useMemorySimulator(), {
      wrapper: StrictMode,
    })
    const session = result.current.session
    const snapshot = result.current.simulation
    rerender()
    expect(result.current.session).toBe(session)
    expect(result.current.simulation).toBe(snapshot)
    act(() => session.next())
    expect(result.current.simulation.liveStepNumber).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('unmount pauses playback and protects against later updates', () => {
    const { result, unmount } = renderHook(() => useMemorySimulator())
    const session = result.current.session
    act(() => session.togglePlayback())
    unmount()
    act(() => vi.advanceTimersByTime(100000))
    expect(session.engine.snapshot().liveStepNumber).toBe(0)
    expect(session.engine.snapshot().status).toBe('paused')
  })

  it('cleans the engine subscription on unmount', () => {
    const { result, unmount } = renderHook(() => useMemorySimulator())
    const session = result.current.session
    unmount()
    const view = session.getSnapshot()
    session.engine.next()
    expect(session.getSnapshot()).toBe(view)
  })
})

describe('simulator configuration and controls', () => {
  it('starts with empty physical memory, empty list and zero statistics', () => {
    render(<MemoryManagementPage />)
    expect(memory()).toEqual(['Empty', 'Empty', 'Empty'])
    expect(screen.getByText(/No resident nodes yet/)).toBeTruthy()
    expect(stat('Total references')).toBe('0')
    expect(stat('Hit ratio')).toBe('0.00%')
  })

  it.each(['FIFO', 'LRU', 'LFU', 'MFU', 'Optimal', 'Second Chance', 'Clock', 'NRU'])(
    'selects and executes %s',
    (name) => {
      render(<MemoryManagementPage />)
      fireEvent.click(screen.getByRole('button', { name }))
      expect(screen.getByRole('button', { name }).getAttribute('aria-pressed')).toBe('true')
      next()
      expect(stat('Total references')).toBe('1')
      expect(memory()).toEqual(['7', 'Empty', 'Empty'])
    },
  )

  it('uses the existing parser for mixed separators and reads/writes', () => {
    render(<MemoryManagementPage />)
    configure('W1, R1\n2', 1)
    next(3)
    expect(stat('Page hits')).toBe('1')
    expect(stat('Page faults')).toBe('2')
    expect(stat('Replacements')).toBe('1')
    expect(stat('Dirty evictions')).toBe('1')
    expect(stat('Simulated disk write-backs')).toBe('1')
    expect(screen.getAllByText(/simulated disk write-back/).length).toBeGreaterThan(0)
  })

  it.each(['1,,2', 'R 2', '-1', '1.5'])('shows inline parser errors for %s', (reference) => {
    render(<MemoryManagementPage />)
    configure(reference)
    expect(screen.getByRole('alert').textContent).toMatch(/Expected|Empty/)
    expect(stat('Total references')).toBe('0')
  })

  it.each(['0', '9', '1.5', ''])('rejects invalid UI capacity %s', (capacity) => {
    render(<MemoryManagementPage />)
    fireEvent.change(screen.getByLabelText('Memory frames'), { target: { value: capacity } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply & reset' }))
    expect(screen.getByRole('alert').textContent).toContain('between 1 and 8')
    expect(memory()).toHaveLength(3)
  })

  it('rejects sequences longer than the documented UI limit', () => {
    render(<MemoryManagementPage />)
    configure(Array(201).fill('1').join(' '))
    expect(screen.getByRole('alert').textContent).toContain('200 references')
  })

  it('supports empty sequences and disables execution', () => {
    render(<MemoryManagementPage />)
    configure('')
    expect(screen.getByRole('button', { name: 'Next Step' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Run' }).hasAttribute('disabled')).toBe(true)
  })

  it('configuration drafts preserve live state until applied and applying clears it', () => {
    render(<MemoryManagementPage />)
    next()
    fireEvent.change(screen.getByLabelText('Memory frames'), { target: { value: '4' } })
    expect(stat('Total references')).toBe('1')
    fireEvent.click(screen.getByRole('button', { name: 'Apply & reset' }))
    expect(stat('Total references')).toBe('0')
    expect(memory()).toHaveLength(4)
  })

  it('manual mode validates identifiers and submits reads/writes by form', () => {
    render(<MemoryManagementPage />)
    fireEvent.change(screen.getByLabelText('Input mode'), { target: { value: 'manual' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply & reset' }))
    fireEvent.change(screen.getByLabelText('Page identifier'), { target: { value: 'bad' } })
    fireEvent.click(screen.getByRole('button', { name: 'Access Page' }))
    expect(screen.getByRole('alert').textContent).toContain('safe integer')
    fireEvent.change(screen.getByLabelText('Page identifier'), { target: { value: '5' } })
    fireEvent.change(screen.getByLabelText('Operation'), { target: { value: 'write' } })
    fireEvent.submit(
      screen.getByRole('button', { name: 'Access Page' }).closest('form') ?? document.body,
    )
    expect(stat('Write accesses')).toBe('1')
    expect(memory()[0]).toBe('5')
    expect(screen.getAllByText('Dirty · M = 1')).toHaveLength(1)
    expect(screen.queryByText('Upcoming')).toBeNull()
  })

  it('Optimal forces sequence mode after a manual session', () => {
    render(<MemoryManagementPage />)
    fireEvent.change(screen.getByLabelText('Input mode'), { target: { value: 'manual' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply & reset' }))
    fireEvent.click(screen.getByRole('button', { name: 'Optimal' }))
    expect(screen.getByRole('option', { name: 'Manual references' }).hasAttribute('disabled')).toBe(
      true,
    )
    expect(screen.queryByRole('button', { name: 'Access Page' })).toBeNull()
    expect(screen.getByText(/Optimal requires a predefined sequence/)).toBeTruthy()
  })

  it('NRU exposes and validates its interval only when selected', () => {
    render(<MemoryManagementPage />)
    expect(screen.queryByLabelText('Reference-bit reset interval')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'NRU' }))
    fireEvent.change(screen.getByLabelText('Reference-bit reset interval'), {
      target: { value: '0' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Apply & reset' }))
    expect(screen.getByRole('alert').textContent).toContain('positive safe integer')
    fireEvent.change(screen.getByLabelText('Reference-bit reset interval'), {
      target: { value: '2' },
    })
    configure('W1 R2 R3')
    next(3)
    expect(
      screen.getAllByText(/Periodic reference-bit reset before access 3/).length,
    ).toBeGreaterThan(0)
    expect(document.querySelector('[data-page-id="1"]')?.textContent).toContain('R = 0 · M = 1')
  })

  it('automatic playback pauses, resumes, completes and resets', () => {
    render(<MemoryManagementPage />)
    configure('1 2 1')
    fireEvent.click(screen.getByRole('button', { name: 'Run' }))
    act(() => vi.advanceTimersByTime(500))
    expect(stat('Total references')).toBe('1')
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    act(() => vi.advanceTimersByTime(5000))
    expect(stat('Total references')).toBe('1')
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }))
    act(() => vi.advanceTimersByTime(1000))
    expect(stat('Total references')).toBe('3')
    expect(screen.getByRole('button', { name: 'Next Step' }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(stat('Total references')).toBe('0')
    expect(screen.getByText('No references processed yet.')).toBeTruthy()
  })

  it('algorithm changes during playback cancel obsolete execution', () => {
    render(<MemoryManagementPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Run' }))
    fireEvent.click(screen.getByRole('button', { name: 'LRU' }))
    act(() => vi.advanceTimersByTime(10000))
    expect(stat('Total references')).toBe('0')
    next()
    expect(stat('Total references')).toBe('1')
  })

  it('configuration changes during playback cancel obsolete execution', () => {
    render(<MemoryManagementPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Run' }))
    configure('4 5', 1)
    act(() => vi.advanceTimersByTime(10000))
    expect(memory()).toEqual(['Empty'])
    next()
    expect(memory()).toEqual(['4'])
  })

  it('previous/next recorded steps and log selection preserve live history', () => {
    render(<MemoryManagementPage />)
    configure('1 2 1')
    next(3)
    fireEvent.click(screen.getByRole('button', { name: 'Previous Step' }))
    expect(stat('Total references')).toBe('2')
    expect(stat('Page hits')).toBe('0')
    fireEvent.click(screen.getByRole('button', { name: 'Next Recorded Step' }))
    expect(stat('Page hits')).toBe('1')
    fireEvent.click(screen.getByRole('button', { name: /^Inspect step 1:/ }))
    expect(stat('Total references')).toBe('1')
    expect(screen.getByText('3 recorded references')).toBeTruthy()
    expect(document.querySelector('.mm-sequence [aria-current="step"]')?.textContent).toBe(
      'R1! Fault',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Return to Latest' }))
    expect(stat('Total references')).toBe('3')
  })

  it('locks rapid next clicks while animating and reset cancels the trace', () => {
    motionPreference.reduced = false
    render(<MemoryManagementPage />)
    next(3)
    expect(stat('Total references')).toBe('1')
    expect(screen.getByText(/Event 1 of/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    act(() => vi.advanceTimersByTime(100000))
    expect(stat('Total references')).toBe('0')
    expect(memory()).toEqual(['Empty', 'Empty', 'Empty'])
  })
})

describe('academic examples through the actual interface', () => {
  it.each([
    ['FIFO', 3, 10, 7],
    ['LRU', 4, 9, 6],
    ['Optimal', 6, 7, 4],
  ] as const)('%s shows expected hits/faults/replacements', (name, hits, faults, replacements) => {
    render(<MemoryManagementPage />)
    fireEvent.click(screen.getByRole('button', { name }))
    next(13)
    expect(stat('Page hits')).toBe(String(hits))
    expect(stat('Page faults')).toBe(String(faults))
    expect(stat('Replacements')).toBe(String(replacements))
  })

  it.each([
    [3, 9],
    [4, 10],
  ])('FIFO Belady at %i frames has %i faults', (capacity, faults) => {
    render(<MemoryManagementPage />)
    configure('1 2 3 4 1 2 5 1 2 3 4 5', capacity)
    next(12)
    expect(stat('Page faults')).toBe(String(faults))
  })

  it('LRU moves the same node to tail without changing its physical frame', () => {
    render(<MemoryManagementPage />)
    fireEvent.click(screen.getByRole('button', { name: 'LRU' }))
    configure('1 2 3 1')
    next(3)
    const first = nodes()[0]
    next()
    expect(nodes()).toEqual([{ id: '2', page: '2' }, { id: '3', page: '3' }, first])
    expect(memory()).toEqual(['1', '2', '3'])
    expect(stat('Page hits')).toBe('1')
  })

  it.each([
    ['LFU', '2'],
    ['MFU', '1'],
  ])('%s renders counters and its frequency victim', (name, victim) => {
    render(<MemoryManagementPage />)
    fireEvent.click(screen.getByRole('button', { name }))
    configure('1 2 1 3', 2)
    next(3)
    expect(document.querySelector('[data-page-id="1"]')?.textContent).toContain('Frequency: 2')
    next()
    expect(document.querySelector(`[data-page-id="${victim}"]`)).toBeNull()
    expect(screen.getAllByText(/frequency/).length).toBeGreaterThan(0)
  })
})

describe('visualizations consume actual snapshots', () => {
  it.each(['fifo', 'lru', 'clock'] as AlgorithmId[])(
    '%s connectors point to actual next/previous IDs',
    (algorithm) => {
      const engine = new SimulationEngine({
        algorithm,
        capacity: 3,
        mode: 'sequence',
        references: [1, 2, 3].map((pageId) => ({ pageId })),
      })
      engine.runAll()
      const step = engine.getStep(3)
      const { container } = render(
        <LinkedListVisualizer policy={step.after} presentation={null} step={step} reducedMotion />,
      )
      for (const node of step.after.nodes) {
        const element = container.querySelector(`[data-node-id="${node.nodeId}"]`)
        expect(element?.textContent).toContain(`Page ${node.pageId}`)
        if (node.nextNodeId !== null)
          expect(
            container
              .querySelector(`[data-source="${node.nodeId}"][data-direction="next"]`)
              ?.getAttribute('data-target'),
          ).toBe(String(node.nextNodeId))
        if (node.previousNodeId != null)
          expect(
            container
              .querySelector(`[data-source="${node.nodeId}"][data-direction="previous"]`)
              ?.getAttribute('data-target'),
          ).toBe(String(node.previousNodeId))
      }
      expect(container.textContent).toContain('Head')
      expect(container.textContent).toContain('Tail')
      if (algorithm === 'clock') {
        expect(container.querySelector('.is-hand')?.getAttribute('data-node-id')).toBe('1')
        expect(container.textContent).not.toContain('null')
      }
      if (algorithm !== 'lru')
        expect(container.querySelector('[data-direction="previous"]')).toBeNull()
    },
  )

  it('Clock preserves the node identity during replacement and advances the hand', () => {
    render(<MemoryManagementPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Clock' }))
    configure('1 2 3', 2)
    next(2)
    const ids = nodes().map((node) => node.id)
    next()
    expect(nodes().map((node) => node.id)).toEqual(ids)
    expect(document.querySelector('.is-hand')?.getAttribute('data-node-id')).toBe('2')
    expect(memory()).toEqual(['3', '2'])
  })

  it('highlights the selected empty frame before the first page arrives', () => {
    const engine = new SimulationEngine({
      algorithm: 'fifo',
      capacity: 1,
      mode: 'sequence',
      references: [{ pageId: 7 }],
    })
    const step = engine.next()
    const presentation = {
      step,
      eventIndex: step.result.events.findIndex((event) => event.type === 'empty-frame'),
    }
    const { container } = render(
      <PhysicalMemory policy={step.before} presentation={presentation} step={step} reducedMotion />,
    )

    expect(container.querySelector('.mm-frame.is-candidate')?.getAttribute('data-frame')).toBe('0')
    expect(container.querySelector('.mm-frame strong')?.textContent).toBe('Empty')
    expect(container.textContent).toContain('empty frame')
  })

  it('highlights the actual victim during the ordered event trace', () => {
    const engine = new SimulationEngine({
      algorithm: 'fifo',
      capacity: 1,
      mode: 'sequence',
      references: [{ pageId: 1 }, { pageId: 2 }],
    })
    engine.runAll()
    const step = engine.getStep(2)
    const presentation = {
      step,
      eventIndex: step.result.events.findIndex((event) => event.type === 'victim-selected'),
    }
    const { container } = render(
      <>
        <LinkedListVisualizer
          policy={step.before}
          presentation={presentation}
          step={step}
          reducedMotion
        />
        <PhysicalMemory
          policy={step.before}
          presentation={presentation}
          step={step}
          reducedMotion
        />
      </>,
    )
    expect(container.querySelector('.mm-node.is-victim')?.getAttribute('data-page-id')).toBe('1')
    expect(container.querySelector('.mm-frame.is-victim')?.getAttribute('data-frame')).toBe('0')
    expect(
      within(screen.getByRole('region', { name: /Linked list diagram/ })).getByText('victim'),
    ).toBeTruthy()
  })
})
