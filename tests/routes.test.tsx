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
    expect(markup).toContain('Open memory management')
    expect(markup).toMatch(/aria-current="page"[^>]*href="\/"/)
  })

  it('renders memory management with the correct active navigation', () => {
    const markup = renderRoute('/memory-management')

    expect(markup).toContain('>Memory Management Simulator</h1>')
    expect(markup).toContain('Simulations are not available yet.')
    expect(markup).toMatch(/aria-current="page"[^>]*href="\/memory-management"/)
    expect(markup).not.toContain('<button')
  })
})
