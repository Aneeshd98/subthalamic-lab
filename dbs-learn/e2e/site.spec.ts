import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { lessons, modules } from '../src/course/content'
import { encode } from '../src/app/progressCode'
import { CODE_FORMAT } from '../src/app/progress'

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

// The page that answers at the course's old address (published from legacy-redirect/ to the
// aneeshd98.github.io site), loaded under that address so it sees the progress saved there.
const OLD = 'https://aneeshd98.github.io/subthalamic-lab/'
const NEW = 'https://fieldandfiber.aneeshdeshpande.dev/'
const legacy = readFileSync(new URL('../../legacy-redirect/404.html', import.meta.url), 'utf8')

test('the old address shows saved progress as a code instead of forwarding it away', async ({ page }) => {
  await page.route('https://aneeshd98.github.io/**', (r) =>
    r.fulfill({ status: 404, contentType: 'text/html', body: r.request().url().endsWith('/setup') ? '<p>setup</p>' : legacy }),
  )
  await page.route(NEW + '**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>new site</p>' }))
  await page.goto(OLD)
  await page.waitForURL(NEW + '#/')
  // A learner with progress at the old address (seeded from a page there that does not forward).
  await page.goto('https://aneeshd98.github.io/setup')
  const done = [lessons[0].id, lessons[4].id, lessons[24].id]
  const passed = [modules[0].id, modules[7].id]
  await page.evaluate(([d, p]) => {
    localStorage.setItem('dbs-learn.done', JSON.stringify(d))
    localStorage.setItem('dbs-learn.passed', JSON.stringify(p))
  }, [done, passed])
  await page.goto(OLD + '#/lesson/' + lessons[5].id)
  await expect(page.getByRole('heading', { name: 'Your Subthalamic Lab progress is saved here' })).toBeVisible()
  await expect(page.getByText(`3 of ${lessons.length} lessons complete, 2 of ${modules.length} practicals passed`)).toBeVisible()
  const code = encode(CODE_FORMAT, [...done.map((id) => 'l:' + id), ...passed.map((id) => 'p:' + id)])
  await expect(page.getByLabel('Your progress code')).toHaveText(code)
  await page.waitForTimeout(500)
  expect(page.url()).toBe(OLD + '#/lesson/' + lessons[5].id)
  const href = (await page.getByRole('link', { name: 'Continue to Subthalamic Lab' }).getAttribute('href'))!
  expect(href.startsWith(NEW + 'subthalamic/#carry=')).toBe(true)
  // Followed in a browser that can keep it, the link brings the progress along too.
  await page.goto(href.replace(NEW, SITE))
  await page.waitForURL(SITE + 'subthalamic/#/lesson/' + lessons[5].id)
  expect(await page.evaluate(() => localStorage.getItem('dbs-learn.done'))).toBe(JSON.stringify(done))
})
