export interface PdfItem {
  str: string
  transform?: number[]
  width?: number
  height?: number
}

interface Box {
  str: string
  x: number
  y: number
  w: number
  h: number
}

interface Line {
  y: number
  h: number
  boxes: Box[]
}

const DATE_HINT = /(?:19|20)\d{2}|present|current/i

function toBoxes(items: PdfItem[]): Box[] | null {
  const boxes: Box[] = []
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue
    const t = it.transform
    if (!t || t.length < 6) return null
    const h = it.height && it.height > 0 ? it.height : Math.hypot(t[2], t[3]) || 10
    boxes.push({ str: it.str, x: t[4], y: t[5], w: it.width ?? it.str.length * h * 0.5, h })
  }
  return boxes
}

function groupLines(boxes: Box[]): Line[] {
  const sorted = [...boxes].sort((a, b) => b.y - a.y || a.x - b.x)
  const lines: Line[] = []
  for (const b of sorted) {
    const last = lines[lines.length - 1]
    if (last && Math.abs(last.y - b.y) <= Math.max(2, Math.min(last.h, b.h) * 0.5)) {
      last.boxes.push(b)
      last.h = Math.max(last.h, b.h)
    } else {
      lines.push({ y: b.y, h: b.h, boxes: [b] })
    }
  }
  for (const l of lines) l.boxes.sort((a, b) => a.x - b.x)
  return lines
}

function lineText(line: Line): string {
  let out = ''
  let prev: Box | null = null
  for (const b of line.boxes) {
    if (prev) {
      const gap = b.x - (prev.x + prev.w)
      const size = Math.min(prev.h, b.h)
      if (gap > size * 2.5) out += ' | '
      else if (gap > size * 0.15 && !out.endsWith(' ') && !b.str.startsWith(' ')) out += ' '
    }
    out += b.str
    prev = b
  }
  return out.replace(/\s+/g, ' ').trim()
}

function linesToText(lines: Line[]): string {
  const out: string[] = []
  let prev: Line | null = null
  for (const l of lines) {
    if (prev && prev.y - l.y > Math.max(prev.h, l.h) * 2.2) out.push('')
    out.push(lineText(l))
    prev = l
  }
  return out.join('\n')
}

function findGutter(boxes: Box[], pageWidth: number): number | null {
  if (pageWidth <= 0 || boxes.length < 6) return null
  const step = Math.max(2, pageWidth / 200)
  const from = pageWidth * 0.2
  const to = pageWidth * 0.8
  const allowed = Math.max(1, Math.floor(boxes.length * 0.1))
  let best: { start: number; end: number } | null = null
  let runStart: number | null = null
  for (let x = from; x <= to + step; x += step) {
    const covering = x > to ? Infinity : boxes.filter((b) => b.x < x && b.x + b.w > x).length
    if (covering <= allowed) {
      if (runStart === null) runStart = x
    } else if (runStart !== null) {
      if (!best || x - runStart > best.end - best.start) best = { start: runStart, end: x }
      runStart = null
    }
  }
  if (!best || best.end - best.start < pageWidth * 0.03) return null
  return (best.start + best.end) / 2
}

function looksLikeColumns(left: Box[], right: Box[]): boolean {
  if (left.length < 3 || right.length < 3) return false
  const leftLines = groupLines(left)
  const rightLines = groupLines(right)
  const shares = (l: Line, others: Line[]) => others.some((o) => Math.abs(o.y - l.y) <= Math.max(2, Math.min(o.h, l.h) * 0.5))
  const loneLeft = leftLines.filter((l) => !shares(l, rightLines)).length
  const loneRight = rightLines.filter((l) => !shares(l, leftLines)).length
  if (loneLeft < 2 || loneRight < 2) return false
  const dateRows = rightLines.filter((l) => DATE_HINT.test(lineText(l))).length
  return dateRows / rightLines.length <= 0.5
}

export function pageItemsToText(items: PdfItem[], pageWidth: number): string {
  const boxes = toBoxes(items)
  if (!boxes) return items.map((i) => i.str ?? '').join(' ')
  if (!boxes.length) return ''

  const gutter = findGutter(boxes, pageWidth)
  if (gutter !== null) {
    const left = boxes.filter((b) => b.x + b.w <= gutter)
    const right = boxes.filter((b) => b.x >= gutter)
    const spanning = boxes.filter((b) => b.x < gutter && b.x + b.w > gutter)
    if (looksLikeColumns(left, right)) {
      const columnTop = Math.max(...left.map((b) => b.y), ...right.map((b) => b.y))
      const above = spanning.filter((b) => b.y > columnTop)
      const below = spanning.filter((b) => b.y <= columnTop)
      return [above, left, right, below]
        .filter((group) => group.length)
        .map((group) => linesToText(groupLines(group)))
        .join('\n\n')
    }
  }
  return linesToText(groupLines(boxes))
}
