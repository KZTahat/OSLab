// Optional verification runner: OSLAB_PLAYWRIGHT_MODULE can point to an external install.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const { chromium } = await import(process.env.OSLAB_PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({
  viewport: { width: 1440, height: 1100 },
  reducedMotion: 'reduce',
})
const errors = []
const results = []
const directory = 'docs/screenshots/phase-6'

await mkdir(directory, { recursive: true })
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

async function open() {
  await page.goto('http://127.0.0.1:5173/#/memory-management')
  await page.getByRole('heading', { name: 'Memory Management Simulator', exact: true }).waitFor()
}

async function select(name) {
  await page.getByRole('button', { name, exact: true }).click()
}

async function configure(sequence, capacity = 3) {
  await page.getByLabel('Reference string', { exact: true }).fill(sequence)
  await page.getByLabel('Memory frames', { exact: true }).fill(String(capacity))
  await page.getByRole('button', { name: 'Apply & reset' }).click()
}

async function step(count) {
  for (let index = 0; index < count; index += 1)
    await page.getByRole('button', { name: 'Next Step', exact: true }).click()
}

async function stat(label) {
  return page.locator(`[data-stat="${label}"]`).textContent()
}

async function screenshot(name) {
  await page.locator(name.startsWith('clock') ? '.mm-list' : '.mm-memory').scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${directory}/${name}.png` })
}

try {
  await open()
  await page.screenshot({ path: `${directory}/overview.png` })
  for (const [algorithm, hits, faults, replacements] of [
    ['FIFO', 3, 10, 7],
    ['LRU', 4, 9, 6],
    ['Optimal', 6, 7, 4],
  ]) {
    await select(algorithm)
    await configure('7 0 1 2 0 3 0 4 2 3 0 3 2')
    await step(13)
    assert.equal(await stat('Page hits'), String(hits))
    assert.equal(await stat('Page faults'), String(faults))
    assert.equal(await stat('Replacements'), String(replacements))
    results.push({ algorithm, hits, faults, replacements })
  }

  await select('FIFO')
  for (const [capacity, faults] of [
    [3, 9],
    [4, 10],
  ]) {
    await configure('1 2 3 4 1 2 5 1 2 3 4 5', capacity)
    await step(12)
    assert.equal(await stat('Page faults'), String(faults))
    results.push({ example: 'Belady', capacity, faults })
  }
  await configure('W1 R1 R2', 1)
  await step(3)
  assert.equal(await stat('Simulated disk write-backs'), '1')
  assert.equal(await stat('Page hits'), '1')

  await select('LRU')
  await configure('1 2 3 1')
  await step(4)
  assert.deepEqual(
    await page
      .locator('[data-node-id]')
      .evaluateAll((nodes) => nodes.map((node) => node.dataset.pageId)),
    ['2', '3', '1'],
  )
  assert.deepEqual(await page.locator('[data-frame] strong').allTextContents(), ['1', '2', '3'])
  await screenshot('lru-desktop')
  await page.locator('.mm-education').scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${directory}/statistics-history-education.png` })

  for (const width of [1440, 1024, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 1100 })
    const dimensions = await page.evaluate(() => ({
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
      main: document.querySelector('main').scrollWidth,
      mainWidth: document.querySelector('main').clientWidth,
    }))
    assert.ok(dimensions.document <= dimensions.viewport, JSON.stringify(dimensions))
    assert.ok(dimensions.main <= dimensions.mainWidth, JSON.stringify(dimensions))
    results.push({ viewport: width, overflow: false })
    await screenshot(`lru-${width}`)
    if (width === 375)
      await page.screenshot({ path: `${directory}/mobile-full.png`, fullPage: true })
  }

  await page.setViewportSize({ width: 1440, height: 1100 })
  for (const algorithm of ['FIFO', 'LRU', 'LFU', 'MFU', 'Second Chance', 'Clock', 'NRU']) {
    await select(algorithm)
    await configure(algorithm === 'NRU' ? 'W1 R2 R1 R3 R4 R2' : '1 2 3 1 4 2', 3)
    await step(6)
    assert.equal(await stat('Total references'), '6')
    if (algorithm === 'LFU' || algorithm === 'Clock' || algorithm === 'NRU')
      await screenshot(algorithm.toLowerCase())
    if (algorithm === 'Clock') {
      assert.equal(await page.locator('[data-direction="next"]').count(), 3)
      assert.equal(await page.locator('.is-hand').count(), 1)
    }
    await page.getByRole('button', { name: 'Previous Step' }).click()
    assert.equal(await stat('Total references'), '5')
    await page.getByRole('button', { name: 'Return to Latest' }).click()
    assert.equal(await stat('Total references'), '6')
    await page.getByLabel('Input mode').selectOption('manual')
    await page.getByRole('button', { name: 'Apply & reset' }).click()
    await page.getByLabel('Page identifier').fill('9')
    await page.getByLabel('Operation', { exact: true }).selectOption('write')
    await page.getByRole('button', { name: 'Access Page' }).click()
    assert.equal(await stat('Write accesses'), '1')
    results.push({ algorithm, sequence: true, manual: true, history: true })
    await page.getByLabel('Input mode').selectOption('sequence')
    await page.getByRole('button', { name: 'Apply & reset' }).click()
  }

  await select('Clock')
  await configure('1 2 3 4 5 6 7 8 9', 8)
  await step(9)
  await page.setViewportSize({ width: 320, height: 900 })
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  assert.equal(await page.locator('[data-node-id]').count(), 8)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
  await screenshot('clock-mobile-8-frames')
  results.push({ example: 'Clock with 8 frames at 320px', overflow: false })

  // Real timers and non-reduced motion: observe ordered candidates, pause, settle, reset.
  await page.setViewportSize({ width: 1440, height: 1100 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  await select('Clock')
  await configure('1 2 3', 2)
  await page.getByLabel('Playback speed').selectOption('150')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await page.waitForFunction(
    () => document.querySelector('[data-stat="Total references"]')?.textContent === '1',
  )
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: 'Next Step', exact: true }).waitFor({ state: 'visible' })
  await page.waitForFunction(
    () =>
      !Array.from(document.querySelectorAll('button')).find(
        (button) => button.textContent === 'Next Step',
      )?.disabled,
  )
  assert.equal(await stat('Total references'), '1')
  await page.getByRole('button', { name: 'Resume', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.mm-node.is-candidate') !== null)
  await screenshot('clock-candidate-animation')
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  assert.equal(await stat('Total references'), '0')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await select('LRU')
  assert.equal(await stat('Total references'), '0')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await page.getByRole('link', { name: 'Open Simulator' }).click()
  assert.equal(await stat('Total references'), '0')
  results.push({
    playback: 'pause/resume/reset/algorithm switch/route cleanup',
    motion: 'candidate inspected',
  })

  await page.getByRole('button', { name: 'LRU', exact: true }).focus()
  await page.keyboard.press('Enter')
  assert.equal(
    await page.getByRole('button', { name: 'LRU', exact: true }).getAttribute('aria-pressed'),
    'true',
  )
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'LFU')
  results.push({ keyboard: 'algorithm activation and tab order' })

  assert.deepEqual(errors, [])
  await writeFile(
    `${directory}/verification.json`,
    JSON.stringify({ results, consoleErrors: errors }, null, 2),
  )
  console.log(JSON.stringify({ results, consoleErrors: errors }, null, 2))
} finally {
  await browser.close()
}
