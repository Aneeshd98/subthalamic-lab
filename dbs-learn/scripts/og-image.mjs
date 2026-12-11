// Renders the social preview image (1200 × 630) from the built landing page, so its wordmark,
// fonts and hero animation are the real ones. Run after `npm run build:site`:
//   node scripts/og-image.mjs
// It writes home/public/og.png; rebuild the site to publish it. Both the landing page and the
// labs point their og:image at it.
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const server = await preview({ build: { outDir: 'site' }, preview: { port: 4196, strictPort: true, host: '127.0.0.1' }, logLevel: 'silent' })
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('http://127.0.0.1:4196/')
  await page.evaluate(async () => {
    const canvas = document.getElementById('field-fiber')
    const mark = document.querySelector('.mark').outerHTML
    document.body.innerHTML = `
      <div class="og">
        <div class="og-copy">
          <div class="og-brand">${mark}<span>Field <b>&amp;</b> Fiber</span></div>
          <p class="eyebrow">Interactive neuromodulation labs</p>
          <h1>Learn neuromodulation by <em>running it</em>.</h1>
          <p class="og-sub">Live signals · Graded practicals · Cited papers</p>
          <p class="og-url">fieldandfiber.aneeshdeshpande.dev</p>
        </div>
        <div class="og-art"></div>
      </div>`
    document.querySelector('.og-art').append(canvas)
    const style = document.createElement('style')
    style.textContent = `
      body { margin: 0; background: radial-gradient(120% 90% at 85% 40%, #121c3a 0%, #0a0f1c 60%); }
      .og { width: 1200px; height: 630px; display: grid; grid-template-columns: 1fr 470px; gap: 48px; align-items: center; padding: 0 64px 0 72px; box-sizing: border-box; }
      .og-brand { display: flex; align-items: center; gap: 14px; font: 600 30px/1 var(--display); color: #e8edf8; letter-spacing: -0.02em; margin-bottom: 40px; }
      .og-brand b { color: #ffb340; font-weight: 600; }
      .og-brand .mark { width: 48px; height: 48px; border-radius: 13px; }
      .og-brand .mark svg { width: 30px; height: 30px; }
      .og .eyebrow { font-size: 15px; color: #7c93ff; margin-bottom: 18px; }
      .og h1 { margin: 0 0 26px; font: 600 64px/1.04 var(--display); letter-spacing: -0.03em; color: #e8edf8; }
      .og h1 em { font-style: normal; color: #7c93ff; }
      .og-sub { margin: 0 0 34px; font: 500 17px/1.4 var(--mono); color: #c1c9dc; white-space: nowrap; }
      .og-url { margin: 0; font: 500 17px/1 var(--mono); color: #8a95ae; }
      .og-art { background: #070b16; border: 1px solid #222c43; border-radius: 26px; padding: 16px; box-shadow: 0 30px 80px -30px rgba(0,0,0,0.8); }
      .og-art canvas { display: block; width: 100%; aspect-ratio: 5 / 4; border-radius: 16px; }`
    document.head.append(style)
    await document.fonts.ready
  })
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'home/public/og.png' })
  console.log('Wrote home/public/og.png')
} finally {
  await browser.close()
  await server.close()
}
