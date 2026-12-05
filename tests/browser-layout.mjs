// Optional browser verification using externally installed Playwright (no app dependency).
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const { chromium } = await import(process.env.OSLAB_PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true })
const phase = process.argv[2] ?? 'after'
assert.ok(['before', 'after'].includes(phase))
const directory = 'docs/screenshots/phase-8'
const results = []
const errors = []
await mkdir(directory, { recursive: true })
const page = await browser.newPage({ reducedMotion: 'reduce' })
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

async function metrics() {
  return page.evaluate(() => {
    const selectors = ['html', 'body', '.app-layout', '.sidebar', '.main-content', '.page-content', '.page-header']
    return Object.fromEntries(selectors.map((selector) => {
      const node = document.querySelector(selector)
      const style = getComputedStyle(node)
      const box = node.getBoundingClientRect()
      return [selector, {
        top: box.top, left: box.left, right: box.right,
        clientHeight: node.clientHeight, scrollHeight: node.scrollHeight,
        clientWidth: node.clientWidth, scrollWidth: node.scrollWidth,
        overflowY: style.overflowY, padding: style.padding,
        marginInline: style.marginInline, scrollTop: node.scrollTop,
      }]
    }))
  })
}

try {
  for (const width of [1920, 1440, 1024, 768, 375, 320]) {
    await page.setViewportSize({ width, height: width <= 375 ? 812 : 1080 })
    for (const [name, route] of [['dashboard', '/'], ['simulator', '/memory-management']]) {
      await page.goto(`${process.env.OSLAB_URL ?? 'http://127.0.0.1:5173'}/#${route}`)
      await page.locator('h1').waitFor()
      const initial = await metrics()
      if ([1920, 375].includes(width)) {
        await page.screenshot({ path: `${directory}/${name}-${width}-${phase}.png` })
      }
      results.push({ width, page: name, initial })
      if (phase === 'before') continue

      const content = initial['.page-content']
      const inset = width > 1024 ? 24 : width > 640 ? 16 : 12
      assert.equal(initial['.page-header'].left - content.left, inset)
      assert.equal(initial['.page-header'].top - content.top, 24)
      assert.equal(content.marginInline, '0px')
      assert.equal(content.overflowY, 'auto')
      for (const selector of ['html', 'body', '.app-layout', '.main-content']) {
        assert.ok(initial[selector].scrollHeight <= initial[selector].clientHeight + 1,
          `${width} ${name}: outer vertical overflow on ${selector}`)
      }
      for (const [selector, box] of Object.entries(initial)) {
        assert.ok(box.scrollWidth <= box.clientWidth + 1,
          `${width} ${name}: horizontal overflow on ${selector}`)
      }
      await page.locator('.page-content').evaluate((node) => { node.scrollTop = node.scrollHeight })
      const end = await metrics()
      assert.equal(end['.sidebar'].top, initial['.sidebar'].top)
      assert.equal(end['.main-content'].scrollTop, 0)
      assert.equal(await page.evaluate(() => window.scrollY), 0)
      const last = page.locator(name === 'simulator' ? '.mm-resource-list > li:last-child' : '.future-modules')
      const box = await last.boundingBox()
      assert.ok(box.y + box.height <= page.viewportSize().height, `${width} ${name}: bottom inaccessible`)

      if (name === 'simulator') {
        const example = page.getByRole('article', { name: 'Belady’s anomaly: three frames' })
        await example.getByRole('button', { name: 'Load Example' }).click()
        const config = await page.locator('.mm-configuration-area').boundingBox()
        const scrollArea = await page.locator('.page-content').boundingBox()
        assert.equal(config.y - scrollArea.y, 16)
        assert.equal(await page.getByLabel('Memory frames', { exact: true }).inputValue(), '3')
        assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')),
          'Simulator configuration area')
        assert.equal(await page.evaluate(() => window.scrollY), 0)
        for (let step = 0; step < 12; step += 1) {
          await page.getByRole('button', { name: 'Next Step', exact: true }).click()
        }
        assert.equal(await page.locator('[data-stat="Page faults"]').textContent(), '9')
        assert.equal(await page.locator('[data-stat="Page hits"]').textContent(), '3')
        for (const selector of ['.mm-sequence', '.mm-list-scroll', '.mm-log']) {
          const overflow = await page.locator(selector).evaluate((node) => getComputedStyle(node).overflow)
          assert.ok(overflow.includes('auto'), `${selector}: intentional scrolling lost`)
        }
        for (const selector of ['.mm-study', '.mm-configuration-area', '.mm-toolbar', '.mm-sequence',
          '.mm-memory', '.mm-list', '.mm-operation', '.mm-statistics', '.mm-log', '.mm-education', '.mm-resources']) {
          await page.locator(selector).scrollIntoViewIfNeeded()
          const bounds = await page.locator(selector).boundingBox()
          assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width,
            `${width}: ${selector} outside horizontal viewport`)
        }
        await page.getByRole('navigation').getByRole('link', { name: 'Dashboard', exact: true }).click()
        await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor()
        assert.equal(await page.locator('.page-content').evaluate((node) => node.scrollTop), 0)
        assert.equal(await page.locator('h1').evaluate((node) => node === document.activeElement), true)
        await page.getByRole('link', { name: 'Open Simulator' }).click()
        await page.getByRole('heading', { name: 'Memory Management Simulator', exact: true }).waitFor()
        assert.equal(await page.locator('.page-content').evaluate((node) => node.scrollTop), 0)
        await page.locator('.skip-link').focus()
        await page.keyboard.press('Enter')
        assert.equal(await page.locator('main').evaluate((node) => node === document.activeElement), true)
      }
    }
  }
  assert.deepEqual(errors, [])
  await writeFile(`${directory}/${phase}-verification.json`,
    JSON.stringify({ node: process.version, browser: browser.version(), results, errors }, null, 2) + '\n')
  console.log(JSON.stringify({ phase, viewports: 6, pages: 2, errors, directory }))
} finally {
  await browser.close()
}
