import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../src/app/router/AppRoutes'

function renderRoute(path: string) {

  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

describe('application routes', () => {
  it('renders the dashboard with a link to memory management', () => {
    const markup = renderRoute('/')

    expect(markup).toContain('>Dashboard</h1>')
    expect(markup).toContain('href="/memory-management"')
    expect(markup).toContain('Open Simulator')
    expect(markup).toMatch(/aria-current="page"[^>]*href="\/"/)
  })

  it('renders memory management with the correct active navigation', () => {
    const markup = renderRoute('/memory-management')

    expect(markup).toContain('>Memory Management Simulator</h1>')
    expect(markup).toContain('Simulations are not available yet.')
    expect(markup).toMatch(/aria-current="page"[^>]*href="\/memory-management"/)
    expect(markup).not.toContain('<button')
  })

  it.each(['/', '/memory-management'])('keeps only supported navigation on %s', (path) => {
    const markup = renderRoute(path)
    const navigation = markup.match(/<nav\b[^>]*>(.*?)<\/nav>/)?.[1] ?? ''

    expect(navigation.match(/<a\b/g)).toHaveLength(2)
    expect(navigation).toContain('>Dashboard</span>')
    expect(navigation).toContain('>Memory Management</span>')
    expect(navigation.match(/aria-current="page"/g)).toHaveLength(1)

    for (const unsupported of ['CPU Scheduling', 'Disk Scheduling', 'Study Notes', 'Learn', 'References', 'Experiments', 'Settings', 'Account']) {
      expect(navigation).not.toContain(unsupported)
    }
  })

  it('connects the primary Dashboard action to the existing simulator scaffold', () => {
    const markup = renderRoute('/')
    const destination = markup.match(/<a\b[^>]*href="([^"]+)"[^>]*>Open Simulator/)?.[1]

    expect(destination).toBe('/memory-management')
    expect(renderRoute(destination ?? '')).toContain('>Simulator workspace</h2>')
  })
})
