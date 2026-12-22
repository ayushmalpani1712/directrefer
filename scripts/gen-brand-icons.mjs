import { readFileSync, writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { chromium } from '@playwright/test'

const root = join(import.meta.dirname, '..')
const source = readFileSync(join(root, 'scripts/assets/directrefer-logo-original.jpeg')).toString('base64')
const font = readFileSync(join(root, 'node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-600-normal.woff2')).toString('base64')
const INK = '#09090D'
const SPLASH = [[1290, 2796], [1179, 2556], [1170, 2532], [1284, 2778], [1125, 2436], [1242, 2688], [828, 1792], [750, 1334], [1640, 2360], [2048, 2732]]

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
try {
  const page = await browser.newPage()
  const out = await page.evaluate(async ({ source, SPLASH, font, INK }) => {
    const face = new FontFace('Brand', `url(data:font/woff2;base64,${font})`, { weight: '600' })
    await face.load()
    document.fonts.add(face)
    const img = new Image()
    img.src = 'data:image/jpeg;base64,' + source
    await img.decode()
    const W = img.naturalWidth, H = img.naturalHeight
    const base = new OffscreenCanvas(W, H)
    const bctx = base.getContext('2d')
    bctx.drawImage(img, 0, 0)
    const src = bctx.getImageData(0, 0, W, H).data
    const bg = [src[0], src[1], src[2]]
    const dist = (r, g, b, c) => Math.hypot(r - c[0], g - c[1], b - c[2])
    const median = (a) => a.sort((x, y) => x - y)[a.length >> 1]
    const rows = new Array(H).fill(0)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (dist(src[i], src[i + 1], src[i + 2], bg) > 60) rows[y]++ }
    let top = 0
    while (rows[top] === 0) top++
    let bottom = top
    while (rows[bottom + 1] > 0) bottom++
    let left = W, right = 0
    const blues = [[], [], []], purples = [[], [], []]
    for (let y = top; y <= bottom; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, r = src[i], g = src[i + 1], b = src[i + 2]
      if (dist(r, g, b, bg) <= 60) continue
      if (x < left) left = x
      if (x > right) right = x
      if (r < 80 && b > 200) { blues[0].push(r); blues[1].push(g); blues[2].push(b) }
      else if (r > 120 && r < 165 && b > 170 && b < 225 && Math.abs(r - g) < 14) { purples[0].push(r); purples[1].push(g); purples[2].push(b) }
    }
    const BLUE = blues.map(median), PURPLE = purples.map(median)
    const pad = 4, S = 8
    const cx = left - pad, cy = top - pad, cw = right - left + 1 + pad * 2, ch = bottom - top + 1 + pad * 2
    let cur = new OffscreenCanvas(cw, ch)
    cur.getContext('2d').drawImage(base, cx, cy, cw, ch, 0, 0, cw, ch)
    for (let step = 0; step < 3; step++) {
      const next = new OffscreenCanvas(cur.width * 2, cur.height * 2)
      const n = next.getContext('2d')
      n.imageSmoothingEnabled = true
      n.imageSmoothingQuality = 'high'
      n.drawImage(cur, 0, 0, next.width, next.height)
      cur = next
    }
    const MW = cw * S, MH = ch * S
    const soft = new OffscreenCanvas(MW, MH)
    const sctx = soft.getContext('2d')
    sctx.fillStyle = `rgb(${bg.join(',')})`
    sctx.fillRect(0, 0, MW, MH)
    sctx.filter = 'blur(5px)'
    sctx.drawImage(cur, 0, 0)
    const px = sctx.getImageData(0, 0, MW, MH).data
    const N = MW * MH
    const label = new Uint8Array(N)
    for (let p = 0; p < N; p++) {
      const i = p * 4, r = px[i], g = px[i + 1], b = px[i + 2]
      const d0 = dist(r, g, b, bg), d1 = dist(r, g, b, BLUE), d2 = dist(r, g, b, PURPLE)
      label[p] = d0 <= d1 && d0 <= d2 ? 0 : d1 <= d2 ? 1 : 2
    }
    const morph = (mask, radius, want) => {
      const tmp = new Uint8Array(N), res = new Uint8Array(N)
      for (let y = 0; y < MH; y++) { let run = 0; const row = y * MW
        const acc = new Int32Array(MW + 1)
        for (let x = 0; x < MW; x++) acc[x + 1] = acc[x] + mask[row + x]
        for (let x = 0; x < MW; x++) { const a = Math.max(0, x - radius), b = Math.min(MW - 1, x + radius); run = acc[b + 1] - acc[a]; tmp[row + x] = want === 'all' ? (run === b - a + 1 ? 1 : 0) : (run > 0 ? 1 : 0) } }
      for (let x = 0; x < MW; x++) { const acc = new Int32Array(MH + 1)
        for (let y = 0; y < MH; y++) acc[y + 1] = acc[y] + tmp[y * MW + x]
        for (let y = 0; y < MH; y++) { const a = Math.max(0, y - radius), b = Math.min(MH - 1, y + radius); const run = acc[b + 1] - acc[a]; res[y * MW + x] = want === 'all' ? (run === b - a + 1 ? 1 : 0) : (run > 0 ? 1 : 0) } }
      return res
    }
    const purple = new Uint8Array(N)
    for (let p = 0; p < N; p++) purple[p] = label[p] === 2 ? 1 : 0
    const opened = morph(morph(purple, 14, 'all'), 14, 'any')
    for (let p = 0; p < N; p++) {
      if (label[p] !== 2 || opened[p]) continue
      const i = p * 4
      label[p] = dist(px[i], px[i + 1], px[i + 2], bg) <= dist(px[i], px[i + 1], px[i + 2], BLUE) ? 0 : 1
    }
    const master = new OffscreenCanvas(MW, MH)
    const mctx = master.getContext('2d')
    const md = mctx.createImageData(MW, MH)
    for (let p = 0; p < N; p++) { const c = label[p] === 1 ? BLUE : label[p] === 2 ? PURPLE : null; if (!c) continue; const i = p * 4; md.data[i] = c[0]; md.data[i + 1] = c[1]; md.data[i + 2] = c[2]; md.data[i + 3] = 255 }
    mctx.putImageData(md, 0, 0)
    let l = MW, r = 0, t = MH, b = 0
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (label[y * MW + x]) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y }
    const mw = r - l + 1, mh = b - t + 1

    const shrink = (w, h) => {
      let c = new OffscreenCanvas(mw, mh)
      c.getContext('2d').drawImage(master, l, t, mw, mh, 0, 0, mw, mh)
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
    const drawMark = (ctx, boxX, boxY, boxW, boxH) => {
      const scale = Math.min(boxW / mw, boxH / mh)
      const w = Math.round(mw * scale), h = Math.round(mh * scale)
      ctx.drawImage(shrink(w, h), Math.round(boxX + (boxW - w) / 2), Math.round(boxY + (boxH - h) / 2))
    }
    const b64 = async (canvas, type = 'image/png', q) => {
      const blob = await canvas.convertToBlob({ type, quality: q })
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      return btoa(s)
    }
    const make = (w, h, paint) => { const c = new OffscreenCanvas(w, h); paint(c.getContext('2d')); return c }
    const files = {}
    const anyIcon = (n) => make(n, n, (c) => drawMark(c, n * 0.12, n * 0.12, n * 0.76, n * 0.76))
    const solid = (n, share) => make(n, n, (c) => { c.fillStyle = INK; c.fillRect(0, 0, n, n); const m = n * (1 - share) / 2; drawMark(c, m, m, n * share, n * share) })
    const bare = (n) => make(n, n, (c) => drawMark(c, 0, 0, n, n))
    files['public/pwa-icon.png'] = await b64(anyIcon(512))
    files['public/pwa-icon-192.png'] = await b64(anyIcon(192))
    files['public/pwa-maskable-512.png'] = await b64(solid(512, 0.62))
    files['public/pwa-maskable-192.png'] = await b64(solid(192, 0.62))
    files['public/apple-touch-icon.png'] = await b64(solid(180, 0.72))
    files['public/favicon-32x32.png'] = await b64(bare(32))
    files['public/favicon-16x16.png'] = await b64(bare(16))
    files['ico48'] = await b64(bare(48))
    files['public/logo-mark.png'] = await b64(make(512, 385, (c) => drawMark(c, 6, 6, 500, 373)))
    files['public/logo-emblem.webp'] = await b64(make(512, 385, (c) => drawMark(c, 6, 6, 500, 373)), 'image/webp', 0.95)
    for (const [w, h] of SPLASH) {
      files[`public/splash/splash-${w}x${h}.png`] = await b64(make(w, h, (c) => {
        c.fillStyle = INK; c.fillRect(0, 0, w, h)
        const mark = Math.round(w * 0.24), markH = Math.round(mark * mh / mw)
        drawMark(c, (w - mark) / 2, (h - markH) / 2, mark, markH)
        const size = Math.round(w * 0.058)
        c.fillStyle = '#F4F4F6'; c.font = `600 ${size}px Brand`; c.textAlign = 'center'; c.textBaseline = 'top'; c.letterSpacing = `${-size * 0.02}px`
        c.fillText('DirectRefer', w / 2, (h + markH) / 2 + size * 0.75)
      }))
    }
    files['scripts/assets/logo-mark-master.png'] = await b64(make(mw, mh, (c) => c.drawImage(master, l, t, mw, mh, 0, 0, mw, mh)))
    return { files, info: { source: [W, H], crop: [cx, cy, cw, ch], master: [mw, mh], BLUE, PURPLE, bg } }
  }, { source, SPLASH, font, INK })

  console.log(JSON.stringify(out.info))
  const buffers = {}
  for (const [name, data] of Object.entries(out.files)) buffers[name] = Buffer.from(data, 'base64')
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
