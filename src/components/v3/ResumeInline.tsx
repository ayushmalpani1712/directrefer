import { useEffect, useRef, useState } from 'react'
import { getViewableFileUrl } from '@/lib/fileUrl'

type Status = 'loading' | 'ready' | 'error'

export function ResumeInline({ url, fileName }: { url: string; fileName: string }) {
  const [status, setStatus] = useState<Status>('loading')
  const box = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let cancelled = false
    const target = box.current
    setStatus('loading')
    const run = async () => {
      const signed = await getViewableFileUrl(url)
      const res = await fetch(signed)
      if (!res.ok) throw new Error('fetch')
      const data = await res.arrayBuffer()
      const lib = await import('pdfjs-dist')
      lib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href
      const pdf = await lib.getDocument({ data }).promise
      if (cancelled || !target) return
      target.innerHTML = ''
      const width = Math.max(120, Math.min(820, target.clientWidth))
      const dpr = window.devicePixelRatio || 1
      for (let n = 1; n <= pdf.numPages; n++) {
        if (cancelled) return
        const page = await pdf.getPage(n)
        const base = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: Math.min(width / base.width, 3) * dpr })
        const canvas = document.createElement('canvas')
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        canvas.style.width = '100%'
        canvas.style.display = 'block'
        canvas.style.marginBottom = '8px'
        canvas.setAttribute('role', 'img')
        canvas.setAttribute('aria-label', `Resume page ${n}`)
        await page.render({ canvas, viewport }).promise
        if (cancelled) return
        target.appendChild(canvas)
      }
      setStatus('ready')
    }
    run().catch(() => { if (!cancelled) setStatus('error') })
    return () => { cancelled = true; if (target) target.innerHTML = '' }
  }, [url])

  const open = async (download: boolean) => {
    try {
      const signed = await getViewableFileUrl(url)
      const a = document.createElement('a')
      a.href = signed
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      if (download) a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
    } catch {
      setStatus('error')
    }
  }

  return (
    <div data-resume-inline={status}>
      <p className="t-meta flex items-center justify-between gap-3 py-2">
        <span className="truncate">{fileName}</span>
        <span className="flex shrink-0 gap-4">
          <button type="button" className="link link-tap" onClick={() => void open(false)}>Open in a new tab</button>
          <button type="button" className="link link-tap" onClick={() => void open(true)}>Download</button>
        </span>
      </p>
      {status === 'loading' && <p className="t-sub py-6" role="status">Loading the resume…</p>}
      {status === 'error' && <p className="t-sub py-6" role="alert">The resume did not open here. Use "Open in a new tab" instead.</p>}
      <div ref={box} className={status === 'ready' ? undefined : 'h-0 overflow-hidden'} />
    </div>
  )
}
