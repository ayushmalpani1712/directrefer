import { readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { chromium } from '@playwright/test'

const root = join(import.meta.dirname, '..')
const font = readFileSync(join(root, 'src/assets/fonts/hanken-grotesk-latin-wght-normal.woff2')).toString('base64')
const mark = readFileSync(join(root, 'public/logo-emblem-dark.webp')).toString('base64')

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Brand; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900; }
html, body { margin: 0; }
body { width: 1200px; height: 630px; box-sizing: border-box; padding: 72px 80px; display: flex; flex-direction: column; justify-content: space-between; background: linear-gradient(135deg, #111522, #1E263B); color: #DCE3EF; font-family: Brand, sans-serif; }
.brand { display: flex; align-items: center; gap: 18px; font-size: 38px; font-weight: 600; letter-spacing: -0.015em; }
.brand img { height: 54px; width: auto; }
h1 { margin: 0; max-width: 900px; color: #FFFFFF; font-size: 84px; line-height: 1.04; font-weight: 600; letter-spacing: -0.038em; }
p { margin: 26px 0 0; max-width: 820px; font-size: 30px; line-height: 1.4; color: #DCE3EF; }
.foot { display: flex; align-items: center; justify-content: space-between; font-size: 26px; color: #98A9C4; }
.foot span:first-child { display: inline-flex; align-items: center; height: 56px; padding: 0 26px; border-radius: 10px; background: #3B5BA9; color: #FFFFFF; font-weight: 600; }
</style>
<div class="brand"><img src="data:image/webp;base64,${mark}" alt="">DirectRefer</div>
<div><h1>Get referred by someone who works there.</h1><p>Find an employee at the company you want and send one short request.</p></div>
<div class="foot"><span>directrefer.in</span><span>Free for job seekers</span></div>`

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.setContent(html)
  await page.evaluate(() => document.fonts.ready)
  writeFileSync(join(root, 'public/og-image.png'), await page.screenshot({ type: 'png' }))
  console.log('wrote public/og-image.png')
} finally {
  await browser.close()
}
