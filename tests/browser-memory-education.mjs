// Optional Chromium verification; reuse the external tooling from Phase 6.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const { chromium } = await import(process.env.OSLAB_PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({
  viewport: { width: 1440, height: 1100 },
  reducedMotion: 'reduce',
})
const directory = 'docs/screenshots/phase-7'
const errors = []
const results = []
await mkdir(directory, { recursive: true })
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

async function select(name) {
  await page.getByRole('button', { name, exact: true }).click()
}

async function capture(selector, name) {
  const viewport = page.viewportSize()
  // The desktop main landmark scrolls independently: fit the whole panel before capture.
  const height = await page.locator(selector).evaluate((node) => node.scrollHeight)
  await page.setViewportSize({ width: viewport.width, height: Math.max(1100, height + 160) })
  await page.locator(selector).scrollIntoViewIfNeeded()
  await page.locator(selector).screenshot({ path: `${directory}/${name}.png` })
  await page.setViewportSize(viewport)
}

async function stat(label) {
  return page.locator(`[data-stat="${label}"]`).textContent()
}

try {
  await page.goto(process.env.OSLAB_URL ?? 'http://127.0.0.1:5173/#/memory-management')
  const notes = page.getByRole('button', { name: 'Study Notes' })
  assert.equal(await notes.getAttribute('aria-expanded'), 'true')
  await notes.focus()
  assert.notEqual(await notes.evaluate((node) => getComputedStyle(node).outlineStyle), 'none')
  await page.keyboard.press('Enter')
  assert.equal(await notes.getAttribute('aria-expanded'), 'false')
  await page.keyboard.press('Space')
  assert.equal(await notes.getAttribute('aria-expanded'), 'true')
  results.push({ check: 'Keyboard disclosure, focus indicator, default expanded', passed: true })

  const cases = [
    ['FIFO', 'Belady’s anomaly: three frames', 3, 12, 3, 9, 0],
    ['FIFO', 'Belady’s anomaly: four frames', 4, 12, 2, 10, 0],
    ['FIFO', 'A dirty page needs write-back', 1, 3, 1, 2, 1],
    ['LRU', 'A hit changes the next victim', 3, 5, 1, 4, 0],
    ['LFU', 'Keep the frequent page: LFU', 2, 4, 1, 3, 0],
    ['MFU', 'Evict the frequent page: MFU', 2, 4, 1, 3, 0],
    ['Optimal', 'Look ahead to the farthest next use', 3, 7, 2, 5, 0],
    ['Second Chance', 'Clear, rotate, then choose', 3, 7, 2, 5, 0],
    ['Clock', 'Follow the Clock hand', 3, 7, 2, 5, 0],
    ['NRU', 'Four classes and a dirty eviction', 4, 8, 2, 6, 1],
    ['NRU', 'Change the reset interval', 2, 3, 0, 3, 0],
  ]
  for (const [algorithm, title, capacity, steps, hits, faults, writeBacks] of cases) {
    await select(algorithm)
    const button = page
      .getByRole('article', { name: title })
      .getByRole('button', { name: 'Load Example' })
    await button.focus()
    await page.keyboard.press('Enter')
    assert.equal(
      await page.getByLabel('Memory frames', { exact: true }).inputValue(),
      String(capacity),
    )
    assert.equal(await page.getByLabel('Input mode', { exact: true }).inputValue(), 'sequence')
    assert.equal(
      await page.evaluate(() => document.activeElement?.getAttribute('aria-label')),
      'Simulator configuration area',
    )
    assert.equal(await stat('Page faults'), '0')
    if (algorithm === 'Optimal') {
      assert.equal(await page.getByRole('option', { name: 'Manual references' }).isDisabled(), true)
    }
    if (algorithm === 'NRU') {
      assert.equal(
        await page.getByLabel('Reference-bit reset interval').inputValue(),
        title.startsWith('Four') ? '4' : '2',
      )
    }
    for (let index = 0; index < steps; index += 1) await select('Next Step')
    assert.equal(await stat('Page hits'), String(hits))
    assert.equal(await stat('Page faults'), String(faults))
    assert.equal(await stat('Simulated disk write-backs'), String(writeBacks))
    results.push({ algorithm, title, hits, faults, writeBacks })
  }

  // Verify source selection and links for every algorithm at all required widths.
  for (const width of [1440, 1024, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 1100 })
    for (const algorithm of [
      'FIFO',
      'LRU',
      'LFU',
      'MFU',
      'Optimal',
      'Second Chance',
      'Clock',
      'NRU',
    ]) {
      await select(algorithm)
      for (const section of ['.mm-study', '.mm-education', '.mm-resources']) {
        await page.locator(section).scrollIntoViewIfNeeded()
        const bounds = await page.locator(section).evaluate((node) => {
          const box = node.getBoundingClientRect()
          return {
            left: box.left,
            right: box.right,
            width: innerWidth,
            scroll: node.scrollWidth,
            client: node.clientWidth,
          }
        })
        assert.ok(
          bounds.left >= 0 && bounds.right <= bounds.width + 1,
          `${width}: ${algorithm} ${section} outside viewport`,
        )
        assert.ok(bounds.scroll <= bounds.client + 1, `${width}: ${algorithm} ${section} overflow`)
      }
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
      )
      const links = page.locator('.mm-resource-list a')
      assert.equal(await links.count(), 2)
      for (const link of await links.all()) {
        assert.equal(await link.getAttribute('target'), '_blank')
        assert.equal(await link.getAttribute('rel'), 'noopener noreferrer')
        assert.match(await link.textContent(), /opens in a new tab/)
      }
    }
    results.push({ width, algorithms: 8, educationAndResourcesOverflow: false })
  }

  // Internal citations must not navigate HashRouter away from the simulator.
  await select('FIFO')
  const url = page.url()
  const citation = page
    .getByRole('region', { name: 'Study Notes' })
    .getByRole('link', { name: '[OSTEP]' })
  await citation.focus()
  await page.keyboard.press('Enter')
  assert.equal(page.url(), url)
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'resource-ostep')
  results.push({ check: 'Keyboard citation navigation preserves route', passed: true })

  // Cancel an active non-reduced-motion trace via Load Example.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page
    .getByRole('article', { name: 'Belady’s anomaly: three frames' })
    .getByRole('button')
    .click()
  await page.getByLabel('Playback speed').selectOption('150')
  await select('Run')
  await page.waitForFunction(
    () => document.querySelector('[data-stat="Page faults"]')?.textContent === '1',
  )
  await page
    .getByRole('article', { name: 'A dirty page needs write-back' })
    .getByRole('button')
    .click()
  await page.waitForTimeout(1500)
  assert.equal(await stat('Page faults'), '0')
  assert.equal(await page.getByRole('button', { name: 'Run', exact: true }).isEnabled(), true)
  await select('Next Step')
  await page.waitForFunction(() => document.querySelector('.mm-operation .badge')?.textContent === 'paused')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  results.push({
    check: 'Load Example cancels playback and active presentation without restarting',
    passed: true,
  })

  await page.setViewportSize({ width: 1440, height: 1100 })
  await select('FIFO')
  await capture('.mm-study', 'study-notes-desktop')
  await capture('.mm-education', 'algorithm-insights-desktop')
  await capture('.mm-resources', 'resources-desktop')
  await select('NRU')
  await capture('.mm-study', 'nru-study-notes-desktop')
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 1100 })
    await capture('.mm-study', `study-notes-mobile-${width}`)
    await capture('.mm-education', `algorithm-insights-mobile-${width}`)
    await capture('.mm-resources', `resources-mobile-${width}`)
  }
  assert.deepEqual(errors, [])
  await writeFile(
    `${directory}/verification.json`,
    JSON.stringify(
      { node: process.version, browser: browser.version(), results, errors },
      null,
      2,
    ) + '\n',
  )
  console.log(JSON.stringify({ checks: results.length, errors, directory }))
} finally {
  await browser.close()
}
