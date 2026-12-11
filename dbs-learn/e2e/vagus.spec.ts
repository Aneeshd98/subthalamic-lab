import { expect, test, type Page } from '@playwright/test'

// Vagus Lab, served from the assembled site.
const ROOT = 'http://127.0.0.1:4194/vagus/'
const LAB = ROOT + '#/lab'

const ready = (page: Page) => expect(page.getByRole('status').filter({ hasText: 'Active now' })).toBeVisible({ timeout: 30_000 })
const pct = async (page: Page, type: 'A' | 'B' | 'C') => {
  const text = await page.getByRole('status').filter({ hasText: 'Active now' }).innerText()
  return Number(new RegExp(`${type} (\\d+)%`).exec(text)![1])
}
const setAmp = async (page: Page, slider: number) => {
  await page.getByRole('slider', { name: 'Amplitude' }).fill(String(slider))
}

test.beforeEach(async ({ page }) => {
  await page.goto(ROOT)
  await page.evaluate(() => localStorage.clear())
  await page.goto(LAB)
})

test('the free lab simulates the nerve and reads out the fibers', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await expect(page.getByRole('heading', { level: 1, name: 'Free lab' })).toBeVisible()
  await ready(page)
  // Low current: no fibers. Then A first, and C only at high current.
  await setAmp(page, 0)
  await expect.poll(() => pct(page, 'A')).toBe(0)
  await expect(page.getByRole('meter', { name: 'Laryngeal EMG' })).toHaveAttribute('aria-valuenow', '0')
  await setAmp(page, 650)
  await expect.poll(() => pct(page, 'A')).toBeGreaterThan(50)
  expect(await pct(page, 'C')).toBe(0)
  expect(Number(await page.getByRole('meter', { name: 'Laryngeal EMG' }).getAttribute('aria-valuenow'))).toBeGreaterThan(100)
  await setAmp(page, 1000)
  await expect.poll(() => pct(page, 'C')).toBeGreaterThan(30)
  expect(Number(await page.getByRole('meter', { name: 'Breathing interval' }).getAttribute('aria-valuenow'))).toBeGreaterThan(0)
  expect(errors).toEqual([])
})

test('a tripolar cuff with slow-fall pulses blocks A while B still reaches the heart', async ({ page }) => {
  await ready(page)
  await page.getByLabel('Cuff wiring').selectOption('tripolar')
  await page.getByRole('group', { name: 'Pulse shape' }).getByRole('button', { name: 'Slow fall' }).click()
  await page.getByRole('group', { name: 'Pulse width' }).getByRole('button', { name: '0.5' }).click()
  await ready(page)
  // Sweep the amplitude and find a setting with B on and A mostly off.
  let found = false
  for (let v = 700; v <= 950 && !found; v += 25) {
    await setAmp(page, v)
    const [a, b] = [await pct(page, 'A'), await pct(page, 'B')]
    if (b >= 50 && a <= 20) found = true
  }
  expect(found).toBe(true)
  expect(Number(await page.getByRole('meter', { name: 'Heart rate' }).getAttribute('aria-valuenow'))).toBeGreaterThan(1)
})

test('the 3D nerve loads, replays a pulse, and switches to the cross-section', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await ready(page)
  await expect(page.locator('.nerve-host[data-ready]')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.nerve-host canvas')).toBeVisible()
  // The canvas has been drawn on: not every pixel is transparent.
  const drawn = await page.locator('.nerve-host canvas').evaluate((c: HTMLCanvasElement) => {
    const copy = document.createElement('canvas')
    copy.width = c.width
    copy.height = c.height
    const g = copy.getContext('2d')!
    g.drawImage(c, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let i = 3; i < d.length; i += 4 * 50) if (d[i] > 0) n++
    return n
  })
  expect(drawn).toBeGreaterThan(50)
  await page.getByRole('button', { name: 'Replay pulse' }).click()
  await page.getByRole('group', { name: 'Nerve view' }).getByRole('button', { name: 'Cross-section' }).click()
  await expect(page.getByRole('img', { name: /Cross-section with/ })).toBeVisible()
  await expect(page.locator('.nerve-host')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('settings are kept between visits', async ({ page }) => {
  await ready(page)
  await page.getByLabel('Cuff wiring').selectOption('bipolar-cathode-brain')
  await page.getByRole('button', { name: 'New subject' }).click()
  const subject = await page.locator('.subject').innerText()
  await page.reload()
  await expect(page.getByLabel('Cuff wiring')).toHaveValue('bipolar-cathode-brain')
  await expect(page.locator('.subject')).toHaveText(subject)
})

for (const width of [320, 390, 768, 1440]) {
  test(`the free lab fits a ${width} px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await ready(page)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    const spill = await page.evaluate(() =>
      [...document.querySelectorAll('.card')].flatMap((card) => {
        const box = card.getBoundingClientRect()
        return [...card.querySelectorAll('button, select, input, h2, b')].filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && (r.right > box.right + 1 || r.left < box.left - 1)
        }).map((el) => el.textContent)
      }),
    )
    expect(spill).toEqual([])
  })
}

test('the landing page links to the course, and the lab links back', async ({ page }) => {
  await page.goto('http://127.0.0.1:4194/')
  await page.locator('#vagus-cta').click()
  await page.waitForURL(ROOT)
  await expect(page.getByRole('heading', { level: 1, name: 'Course map' })).toBeVisible()
  await page.getByRole('link', { name: /All labs/ }).click()
  await page.waitForURL('http://127.0.0.1:4194/')
})

test('the course map lists every module and opens a lesson', async ({ page }) => {
  await page.goto(ROOT)
  await expect(page.locator('.module-card')).toHaveCount(5)
  await page.getByRole('link', { name: 'Start learning' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'What the cuff surrounds' })).toBeVisible()
  await ready(page)
})

test('a lesson completes after its checkpoint, and progress is kept', async ({ page }) => {
  await page.goto(ROOT + '#/lesson/mixed-nerve')
  await page.getByRole('tab', { name: 'Checkpoint' }).click()
  await page.getByRole('button', { name: /^A A fibers/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Not quite')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Complete lesson' })).toBeDisabled()
  await page.getByRole('button', { name: /^C C fibers/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: 'Complete lesson' }).click()
  await expect(page.getByText('Lesson complete')).toBeVisible()
  await page.reload()
  await expect(page.locator('.progress-mini')).toContainText('1/14')
})

test('a prediction gates the lab until made or skipped', async ({ page }) => {
  await page.goto(ROOT + '#/lesson/conduction')
  await expect(page.getByRole('slider', { name: 'Amplitude' })).toHaveCount(0)
  await page.getByLabel('Prediction').getByRole('button', { name: /^C C$/ }).click()
  await ready(page)
  await page.getByRole('button', { name: 'Show what happened' }).click()
  await expect(page.getByText('Your prediction held')).toBeVisible()
})

test('a module practical hides the fibers and is graded from the readouts', async ({ page }) => {
  await page.goto(ROOT + '#/lesson/selective-b')
  await page.getByRole('group', { name: 'Lab mode' }).getByRole('button', { name: /Practical/ }).click()
  await expect(page.getByText(/^Ready. Fiber counts are hidden/)).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.recruit-card')).toHaveCount(0)
  // The starting setting fails: the larynx is still driven.
  await page.getByRole('button', { name: 'Verify practical' }).click()
  await expect(page.getByText('Laryngeal A fibers are still reaching the larynx')).toBeVisible()
  // Tripolar, slow fall, about 6 mA: heart slowed with no EMG.
  await page.getByLabel('Cuff wiring').selectOption('tripolar')
  await page.getByRole('group', { name: 'Pulse shape' }).getByRole('button', { name: 'Slow fall' }).click()
  await page.getByRole('slider', { name: 'Amplitude' }).fill('750')
  await expect(page.getByRole('button', { name: 'Verify practical' })).toBeEnabled({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Verify practical' }).click()
  await expect(page.getByText('Practical passed')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('tab', { name: 'Checkpoint' }).click()
  await page.getByRole('button', { name: /^A Above the window/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByRole('button', { name: 'Complete lesson' })).toBeEnabled()
})

test('a practical with typed answers checks them against the hidden thresholds', async ({ page }) => {
  await page.goto(ROOT + '#/lesson/distance')
  await page.getByRole('group', { name: 'Lab mode' }).getByRole('button', { name: /Practical/ }).click()
  await page.getByLabel('EMG threshold at 0.1 ms').fill('5')
  await page.getByLabel('EMG threshold at 0.5 ms').fill('5')
  await expect(page.getByRole('button', { name: 'Verify practical' })).toBeEnabled({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Verify practical' }).click()
  await expect(page.getByText('off by more than 20%').first()).toBeVisible({ timeout: 30_000 })
})

for (const width of [320, 1440]) {
  test(`a lesson with its practical fits a ${width} px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(ROOT + '#/lesson/distance')
    await page.getByRole('group', { name: 'Lab mode' }).getByRole('button', { name: /Practical/ }).click()
    await expect(page.getByText(/^Ready. Fiber counts are hidden/)).toBeVisible({ timeout: 30_000 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

test('a progress code brings progress back after the browser forgets it', async ({ page }) => {
  await page.goto(ROOT + '#/lesson/mixed-nerve')
  await page.getByRole('tab', { name: 'Checkpoint' }).click()
  await page.getByRole('button', { name: /^C C fibers/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: 'Complete lesson' }).click()
  await page.goto(ROOT + '#/')
  const code = (await page.getByLabel('Your progress code').innerText()).trim()
  expect(code).toMatch(/^VL-/)
  // An isolated browser session starts empty.
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.locator('.progress-mini')).toContainText('0/14')
  await page.getByLabel('Progress code to restore').fill(code.toLowerCase().replace(/-/g, ' '))
  await page.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByText('Restored 1 item from your code.')).toBeVisible()
  await expect(page.locator('.progress-mini')).toContainText('1/14')
  await page.reload()
  await expect(page.locator('.progress-mini')).toContainText('1/14')
  // A typo is refused rather than misread.
  await page.getByLabel('Progress code to restore').fill(code.slice(0, -1) + (code.endsWith('Z') ? 'Y' : 'Z'))
  await page.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByText(/does not check out/)).toBeVisible()
})
