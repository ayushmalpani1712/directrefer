import { readFileSync, writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { chromium } from '@playwright/test'

const root = join(import.meta.dirname, '..')
const master = readFileSync(join(root, 'scripts/assets/logo-mark-master.png')).toString('base64')
const font = readFileSync(join(root, 'src/assets/fonts/hanken-grotesk-latin-wght-normal.woff2')).toString('base64')
const LIGHT = { from: '#3B5BA9', to: '#2B4587', arrow: '#6E8BD0' }
const DARK = { from: '#DCE3EF', to: '#DCE3EF', arrow: '#6E8BD0' }
const GROUND = ['#111522', '#1E263B']
const NAME = '#DCE3EF'
const SPLASH = [[1290, 2796], [1179, 2556], [1170, 2532], [1284, 2778], [1125, 2436], [1242, 2688], [828, 1792], [750, 1334], [1640, 2360], [2048, 2732]]

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' })
try {
  const page = await browser.newPage()
  const files = await page.evaluate(async ({ master, font, LIGHT, DARK, GROUND, NAME, SPLASH }) => {
    const face = new FontFace('Brand', `url(data:font/woff2;base64,${font})`, { weight: '100 900' })
    await face.load()
    document.fonts.add(face)
    const img = new Image()
    img.src = 'data:image/png;base64,' + master
    await img.decode()
    const mw = img.naturalWidth, mh = img.naturalHeight
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
    const tint = (tone) => {
      const c = new OffscreenCanvas(mw, mh)
      const x = c.getContext('2d')
      x.drawImage(img, 0, 0)
      const id = x.getImageData(0, 0, mw, mh), a = id.data
      const from = hex(tone.from), to = hex(tone.to), arrow = hex(tone.arrow)
      for (let p = 0; p < mw * mh; p++) {
        const i = p * 4
        if (a[i + 3] === 0) continue
        const isArrow = a[i] > 90
        const u = Math.min(1, Math.max(0, (1 - (p % mw) / mw) * 0.35 + (Math.floor(p / mw) / mh) * 0.65))
        for (let k = 0; k < 3; k++) a[i + k] = isArrow ? arrow[k] : Math.round(from[k] * (1 - u) + to[k] * u)
      }
      x.putImageData(id, 0, 0)
      return c
    }
    const marks = { light: tint(LIGHT), dark: tint(DARK) }
    const shrink = (src, w, h) => {
      let c = src
      while (c.width / 2 >= w) {
        const n = new OffscreenCanvas(Math.round(c.width / 2), Math.round(c.height / 2))
        const x = n.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'
        x.drawImage(c, 0, 0, n.width, n.height); c = n
      }
      const f = new OffscreenCanvas(w, h)
      const x = f.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'
      x.drawImage(c, 0, 0, w, h)
      return f
    }
    const drawMark = (ctx, mark, boxX, boxY, boxW, boxH) => {
      const scale = Math.min(boxW / mw, boxH / mh)
      const w = Math.round(mw * scale), h = Math.round(mh * scale)
      ctx.drawImage(shrink(marks[mark], w, h), Math.round(boxX + (boxW - w) / 2), Math.round(boxY + (boxH - h) / 2))
    }
    const ground = (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, GROUND[0]); g.addColorStop(1, GROUND[1]); c.fillStyle = g; c.fillRect(0, 0, w, h) }
    const b64 = async (canvas, type = 'image/png', q) => {
      const blob = await canvas.convertToBlob({ type, quality: q })
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      return btoa(s)
    }
    const make = (w, h, paint) => { const c = new OffscreenCanvas(w, h); paint(c.getContext('2d')); return c }
    const anyIcon = (n) => make(n, n, (c) => drawMark(c, 'light', n * 0.12, n * 0.12, n * 0.76, n * 0.76))
    const solid = (n, share) => make(n, n, (c) => { ground(c, n, n); const m = n * (1 - share) / 2; drawMark(c, 'dark', m, m, n * share, n * share) })
    const bare = (n) => make(n, n, (c) => drawMark(c, 'light', 0, 0, n, n))
    const emblem = (mark) => make(512, 385, (c) => drawMark(c, mark, 6, 6, 500, 373))
    const out = {}
    out['public/pwa-icon.png'] = await b64(anyIcon(512))
    out['public/pwa-icon-192.png'] = await b64(anyIcon(192))
    out['public/pwa-maskable-512.png'] = await b64(solid(512, 0.62))
    out['public/pwa-maskable-192.png'] = await b64(solid(192, 0.62))
    out['public/apple-touch-icon.png'] = await b64(solid(180, 0.72))
    out['public/favicon-32x32.png'] = await b64(bare(32))
    out['public/favicon-16x16.png'] = await b64(bare(16))
    out['ico48'] = await b64(bare(48))
    out['public/logo-mark.png'] = await b64(emblem('light'))
    out['public/logo-emblem.webp'] = await b64(emblem('light'), 'image/webp', 0.95)
    out['public/logo-emblem-dark.webp'] = await b64(emblem('dark'), 'image/webp', 0.95)
    for (const [w, h] of SPLASH) {
      out[`public/splash/splash-${w}x${h}.png`] = await b64(make(w, h, (c) => {
        ground(c, w, h)
        const mark = Math.round(w * 0.24), markH = Math.round(mark * mh / mw)
        drawMark(c, 'dark', (w - mark) / 2, (h - markH) / 2, mark, markH)
        const size = Math.round(w * 0.058)
        c.fillStyle = NAME; c.font = `600 ${size}px Brand`; c.textAlign = 'center'; c.textBaseline = 'top'; c.letterSpacing = `${-size * 0.02}px`
        c.fillText('DirectRefer', w / 2, (h + markH) / 2 + size * 0.75)
      }))
    }
    return out
  }, { master, font, LIGHT, DARK, GROUND, NAME, SPLASH })

  const buffers = {}
  for (const [name, data] of Object.entries(files)) buffers[name] = Buffer.from(data, 'base64')
  mkdirSync(join(root, 'public/splash'), { recursive: true })
  for (const [name, buf] of Object.entries(buffers)) if (name !== 'ico48') writeFileSync(join(root, name), buf)
  const entries = [[16, buffers['public/favicon-16x16.png']], [32, buffers['public/favicon-32x32.png']], [48, buffers.ico48]]
  const header = Buffer.alloc(6 + entries.length * 16)
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(entries.length, 4)
  let offset = header.length
  entries.forEach(([size, buf], i) => {
    const at = 6 + i * 16
    header[at] = size; header[at + 1] = size; header[at + 2] = 0; header[at + 3] = 0
    header.writeUInt16LE(1, at + 4); header.writeUInt16LE(32, at + 6)
    header.writeUInt32LE(buf.length, at + 8); header.writeUInt32LE(offset, at + 12)
    offset += buf.length
  })
  writeFileSync(join(root, 'public/favicon.ico'), Buffer.concat([header, ...entries.map(([, buf]) => buf)]))
  console.log('wrote', Object.keys(buffers).length, 'files')
} finally {
  await browser.close()
}
