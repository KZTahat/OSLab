import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DashboardPage } from '../src/pages/dashboard/DashboardPage'

function renderDashboard() {

  return renderToStaticMarkup(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  )
}

describe('Dashboard', () => {
  it('renders a single page heading and the introductory description', () => {
    const markup = renderDashboard()

    expect(markup.match(/<h1\b/g)).toHaveLength(1)
    expect(markup).toContain('>Dashboard</h1>')
    expect(markup).toContain('Explore interactive simulations and learn how operating systems work.')
  })

  it('presents the memory management module and a client-side navigation action', () => {
    const markup = renderDashboard()

    expect(markup).toContain('>Memory Management Simulator</h2>')
    expect(markup).toContain('Visualize page replacement algorithms, explore linked list operations, and understand how physical memory changes with every page reference.')
    expect(markup).toMatch(/<a\b[^>]*href="\/memory-management"[^>]*>Open Simulator/)
    expect(markup.match(/<a\b/g)).toHaveLength(1)
  })

  it('lists exactly eight supported algorithms as informational labels', () => {
    const markup = renderDashboard()
    const list = markup.match(/<ul\b[^>]*>(.*?)<\/ul>/)?.[1] ?? ''

    expect(markup).toContain('>Supported Algorithms</h2>')
    expect(list.match(/<li\b/g)).toHaveLength(8)

    for (const name of ['FIFO', 'LRU', 'LFU', 'MFU', 'Optimal', 'Second Chance', 'Clock', 'NRU']) {
      expect(list).toContain(`>${name}</li>`)
    }

    expect(list).not.toMatch(/<(a|button)\b|tabindex=/)
  })

  it.each([
    ['CPU Scheduling', 'Explore process scheduling algorithms and visualize CPU execution timelines.'],
    ['Disk Scheduling', 'Understand disk scheduling strategies and visualize disk head movement.'],
  ])('identifies %s as unavailable without a navigation action', (title, description) => {
    const markup = renderDashboard()
    const sections = markup.match(/<section\b[\s\S]*?<\/section>/g) ?? []
    const card = sections.find((section) => section.includes(`>${title}</h2>`)) ?? ''

    expect(card).toContain(description)
    expect(card).toContain('>Coming Soon</span>')
    expect(card).not.toMatch(/<(a|button)\b|tabindex=/)
  })

  it('keeps icons decorative and omits simulator controls', () => {
    const markup = renderDashboard()
    const icons = markup.match(/<svg\b[^>]*>/g) ?? []

    expect(icons.length).toBeGreaterThan(0)

    for (const icon of icons) {
      expect(icon).toContain('aria-hidden="true"')
    }

    expect(markup).not.toMatch(/<(button|input|select|textarea|img)\b/)
  })
})
