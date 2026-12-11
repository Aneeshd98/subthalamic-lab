import { expect, test } from '@playwright/test'
import { lessons, modules } from '../src/course/content'

// The assembled site: the Field & Fiber landing page, with Subthalamic Lab at /subthalamic/.
const SITE = 'http://127.0.0.1:4194/'

test('the landing page lists the labs with facts taken from the course', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(SITE)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('running it')
  await expect(page.getByRole('heading', { name: 'Subthalamic Lab' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Vagus Lab' })).toBeVisible()
  await expect(page.locator('#stn-size')).toHaveText(`${modules.length} modules, ${lessons.length} lessons`)
  await expect(page.locator('#stn-progress')).toBeHidden()
  await expect(page.locator('#stn-cta')).toHaveAttribute('href', 'subthalamic/')
  expect(errors).toEqual([])
})

test('links from before the move land on the same lesson in Subthalamic Lab', async ({ page }) => {
  await page.goto(SITE + '#/lesson/' + lessons[3].id)
  await page.waitForURL(SITE + 'subthalamic/#/lesson/' + lessons[3].id)
  await expect(page.getByRole('heading', { level: 1, name: lessons[3].title })).toBeVisible()
  // And the lab links back to the landing page.
  await page.getByRole('link', { name: /All labs/ }).click()
  await page.waitForURL(SITE)
})

test('progress carried from the old address still reaches the lab', async ({ page }) => {
  const file = { app: 'subthalamic-lab', version: 1, exported: '2026-12-11T00:00:00.000Z', progress: { done: [lessons[0].id] } }
  const b64 = Buffer.from(JSON.stringify(file)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  await page.goto(`${SITE}#carry=${b64}&to=${encodeURIComponent('#/lesson/' + lessons[1].id)}`)
  await page.waitForURL(SITE + 'subthalamic/#/lesson/' + lessons[1].id)
  expect(await page.evaluate(() => localStorage.getItem('dbs-learn.done'))).toBe(JSON.stringify([lessons[0].id]))
})

test('a returning learner is offered the next lesson', async ({ page }) => {
  await page.goto(SITE + '404.html')
  await page.evaluate((id) => localStorage.setItem('dbs-learn.done', JSON.stringify([id])), lessons[0].id)
  await page.goto(SITE)
  await expect(page.locator('#stn-count')).toHaveText(`1 of ${lessons.length} lessons`)
  await expect(page.locator('#stn-cta')).toHaveText('Continue the lab')
  await expect(page.locator('#hero-cta')).toHaveAttribute('href', 'subthalamic/#/lesson/' + lessons[1].id)
  await expect(page.locator('#hero-note')).toContainText(lessons[1].title)
})

for (const width of [320, 390, 768, 1440]) {
  test(`the landing page fits a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(SITE)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    // No text smaller than 12px, and nothing spills out of its card.
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
        .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12)
        .map((e) => e.textContent!.trim().slice(0, 30)),
    )
    expect(small).toEqual([])
    const spill = await page.evaluate(() =>
      [...document.querySelectorAll('.lab, .how-item')].filter((card) => {
        const r = card.getBoundingClientRect()
        return [...card.querySelectorAll('*')].some((c) => c.getBoundingClientRect().right > r.right + 1)
      }).length,
    )
    expect(spill).toBe(0)
  })
}

test('the hero animation paints, and holds still for reduced motion', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.goto(SITE)
  await page.waitForTimeout(300)
  const painted = () =>
    page.evaluate(() => {
      const c = document.getElementById('field-fiber') as HTMLCanvasElement
      return c.toDataURL()
    })
  const a = await painted()
  await page.waitForTimeout(400)
  expect(await painted()).toBe(a)
  expect(a.length).toBeGreaterThan(5000)
  await ctx.close()
})

test('links to the landing page and the lab both carry the social preview image', async ({ page, request }) => {
  for (const path of ['', 'subthalamic/']) {
    await page.goto(SITE + path)
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://fieldandfiber.aneeshdeshpande.dev/og.png')
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image')
  }
  const img = await request.get(SITE + 'og.png')
  expect(img.status()).toBe(200)
  expect(img.headers()['content-type']).toContain('image/png')
})
