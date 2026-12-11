import { expect, test, type Page } from '@playwright/test'

// Vagus Lab, served from the assembled site.
const LAB = 'http://127.0.0.1:4194/vagus/'

const ready = (page: Page) => expect(page.getByRole('status').filter({ hasText: 'Active now' })).toBeVisible({ timeout: 30_000 })
const pct = async (page: Page, type: 'A' | 'B' | 'C') => {
  const text = await page.getByRole('status').filter({ hasText: 'Active now' }).innerText()
  return Number(new RegExp(`${type} (\\d+)%`).exec(text)![1])
}
const setAmp = async (page: Page, slider: number) => {
  await page.getByRole('slider', { name: 'Amplitude' }).fill(String(slider))
}

test.beforeEach(async ({ page }) => {
  await page.goto(LAB)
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

test('the landing page links to the free lab, and the lab links back', async ({ page }) => {
  await page.goto('http://127.0.0.1:4194/')
  await page.locator('#vagus-cta').click()
  await page.waitForURL(LAB)
  await ready(page)
  await page.getByRole('link', { name: /All labs/ }).click()
  await page.waitForURL('http://127.0.0.1:4194/')
})
