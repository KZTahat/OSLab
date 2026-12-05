// @vitest-environment jsdom
import { StrictMode } from 'react'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MemoryManagementPage } from '../src/pages/memory-management/MemoryManagementPage'
import { algorithmRegistry } from '../src/features/memory-management/core/algorithms/algorithmRegistry'
import { educationContent } from '../src/features/memory-management/education/content'
import { practicalExamples } from '../src/features/memory-management/education/examples'
import { academicReferences } from '../src/features/memory-management/education/references'

const motionPreference = vi.hoisted(() => ({ reduced: true }))

vi.mock('motion/react', async (importOriginal) => {
  const original = await importOriginal<typeof import('motion/react')>()

  return { ...original, useReducedMotion: () => motionPreference.reduced }
})

beforeEach(() => {
  vi.useFakeTimers()
  motionPreference.reduced = true
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function select(id: string) {
  const descriptor = algorithmRegistry.find((entry) => entry.id === id)!
  fireEvent.click(
    screen.getByRole('button', { name: id === 'optimal' ? 'Optimal' : descriptor.shortName }),
  )
}

function load(title: string) {
  fireEvent.click(
    within(screen.getByRole('article', { name: title })).getByRole('button', {
      name: 'Load Example',
    }),
  )
}

function stat(name: string) {

  return document.querySelector(`[data-stat="${name}"]`)?.textContent
}

it('places education around the existing simulator in the requested order', () => {
  render(<MemoryManagementPage />)
  const headings = screen.getAllByRole('heading', { level: 2 }).map((item) => item.textContent)
  const sequence = [
    'Algorithm Overview',
    'Study Notes',
    'Simulator Configuration',
    'Execution Log',
    'Algorithm Insights',
    'Resources & References',
  ]
  const positions = sequence.map((title) => headings.indexOf(title))
  expect(positions.every((position) => position >= 0)).toBe(true)
  expect(positions).toEqual([...positions].sort((a, b) => a - b))
})

it('starts expanded, toggles Study Notes, and preserves the chosen disclosure state on algorithm changes', () => {
  render(<MemoryManagementPage />)
  const toggle = screen.getByRole('button', { name: 'Study Notes' })
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByRole('heading', { name: 'Overview' })).toBeDefined()
  fireEvent.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('heading', { name: 'Overview' })).toBeNull()
  select('nru')
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(toggle)
  expect(screen.getByText(educationContent.nru.overview)).toBeDefined()
  expect(document.getElementById(toggle.getAttribute('aria-controls')!)).not.toBeNull()
})

it.each(algorithmRegistry)(
  'updates notes, complexity, characteristics, examples and references for $id',
  ({ id }) => {
    render(<MemoryManagementPage />)
    select(id)
    const content = educationContent[id]
    expect(screen.getByText(content.overview)).toBeDefined()
    expect(screen.getByText(content.structure)).toBeDefined()
    expect(screen.getByText(content.replacement)).toBeDefined()
    const insights = within(screen.getByRole('region', { name: 'Algorithm Insights' }))
    expect(insights.getByRole('heading', { name: 'Time & Space Complexity' })).toBeDefined()
    for (const item of content.complexity) expect(insights.getByText(item.text)).toBeDefined()
    for (const point of content.characteristics)
      expect(insights.getByText(`${point.term}.`)).toBeDefined()
    for (const example of content.examples)
      expect(insights.getByRole('article', { name: example.title })).toBeDefined()
    const resources = within(screen.getByRole('region', { name: 'Resources & References' }))
    const links = resources.getAllByRole('link')
    expect(links).toHaveLength(content.references.length)
    for (const [index, source] of content.references.entries()) {
      expect(links[index].getAttribute('href')).toBe(academicReferences[source].url)
      expect(links[index].getAttribute('target')).toBe('_blank')
      expect(links[index].getAttribute('rel')).toBe('noopener noreferrer')
      expect(links[index].textContent).toContain('opens in a new tab')
    }
    if (id !== 'fifo') expect(screen.queryByText(educationContent.fifo.overview)).toBeNull()
  },
)

it.each(Object.values(practicalExamples).flat())(
  'loads $id coherently without executing',
  (example) => {
    render(
      <StrictMode>
        <MemoryManagementPage />
      </StrictMode>,
    )
    select(example.configuration.algorithm)
    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }))
    // Unapplied edits must be replaced along with applied configuration.
    fireEvent.change(screen.getByLabelText('Reference string'), {
      target: { value: 'invalid draft' },
    })
    fireEvent.change(screen.getByLabelText('Memory frames'), { target: { value: '8' } })
    load(example.title)
    expect((screen.getByLabelText('Memory frames') as HTMLInputElement).value).toBe(
      String(example.configuration.capacity),
    )
    expect((screen.getByLabelText('Input mode') as HTMLSelectElement).value).toBe('sequence')
    expect((screen.getByLabelText('Reference string') as HTMLTextAreaElement).value).toBe(
      example.configuration.references
        .map((item) => `${item.operation === 'write' ? 'W' : ''}${item.pageId}`)
        .join(', '),
    )
    if (example.configuration.algorithm === 'nru') {
      expect(
        (screen.getByLabelText('Reference-bit reset interval') as HTMLInputElement).value,
      ).toBe(String(example.configuration.options.resetInterval))
    }
    expect(stat('Page faults')).toBe('0')
    expect(stat('Page hits')).toBe('0')
    expect(document.querySelectorAll('[data-node-id]')).toHaveLength(0)
    expect(document.activeElement).toBe(
      screen.getByRole('group', { name: 'Simulator configuration area' }),
    )
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    expect(
      within(screen.getByRole('group', { name: 'Simulator configuration area' })).getByRole(
        'status',
      ).textContent,
    ).toContain(example.title)
    act(() => vi.advanceTimersByTime(100000))
    expect(stat('Page faults')).toBe('0')
    for (let index = 0; index < example.configuration.references.length; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Next Step' }))
    }
    expect(stat('Page hits')).toBe(String(example.expected.hits))
    expect(stat('Page faults')).toBe(String(example.expected.faults))
    expect(stat('Simulated disk write-backs')).toBe(String(example.expected.writeBacks))
  },
)

it.each(['pending playback', 'active trace', 'paused trace', 'history review'])(
  'safely replaces a session during %s',
  (state) => {
    motionPreference.reduced = state === 'history review'
    render(<MemoryManagementPage />)
    if (state === 'history review') {
      fireEvent.click(screen.getByRole('button', { name: 'Next Step' }))
      fireEvent.click(screen.getByRole('button', { name: 'Next Step' }))
      fireEvent.click(screen.getByRole('button', { name: 'Previous Step' }))
    } else {
      fireEvent.click(screen.getByRole('button', { name: 'Run' }))
      if (state !== 'pending playback') act(() => vi.advanceTimersByTime(500))
      if (state === 'paused trace') fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    }
    load(practicalExamples.fifo[2].title)
    act(() => vi.advanceTimersByTime(100000))
    expect(stat('Page faults')).toBe('0')
    expect(document.querySelectorAll('[data-node-id]')).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Run' })).toBeDefined()
    expect(
      (screen.getByRole('button', { name: 'Return to Latest' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }))
    act(() => vi.advanceTimersByTime(100000))
    expect(stat('Page faults')).toBe('1')
  },
)

it('loads from manual mode and preserves the Optimal sequence restriction', () => {
  render(<MemoryManagementPage />)
  fireEvent.change(screen.getByLabelText('Input mode'), { target: { value: 'manual' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply & reset' }))
  load(practicalExamples.fifo[2].title)
  expect((screen.getByLabelText('Input mode') as HTMLSelectElement).value).toBe('sequence')
  select('optimal')
  load(practicalExamples.optimal[0].title)
  expect(
    (screen.getByRole('option', { name: 'Manual references' }) as HTMLOptionElement).disabled,
  ).toBe(true)
})

it('moves citation focus to the resource without modifying the routing hash', () => {
  render(<MemoryManagementPage />)
  const hash = window.location.hash
  fireEvent.click(
    within(screen.getByRole('region', { name: 'Study Notes' })).getByRole('link', {
      name: '[OSTEP]',
    }),
  )
  expect(window.location.hash).toBe(hash)
  expect(document.activeElement?.id).toBe('resource-ostep')
})

it('cleans up after loading an example and resuming playback', () => {
  const { unmount } = render(<MemoryManagementPage />)
  load(practicalExamples.fifo[0].title)
  fireEvent.click(screen.getByRole('button', { name: 'Run' }))
  unmount()
  act(() => vi.advanceTimersByTime(100000))
  expect(vi.getTimerCount()).toBe(0)
})
