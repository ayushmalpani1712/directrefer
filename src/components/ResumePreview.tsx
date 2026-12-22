import { Button, IconButton, BrandLoader } from '@/components/ds'
import { useEffect, useState, useCallback, useRef } from 'react'
import { Download, ExternalLink, FileText, X } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { getViewableFileUrl } from '@/lib/fileUrl'
import type { PDFDocumentProxy } from 'pdfjs-dist'

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null
function loadPdfjs() {
  pdfjsPromise ??= import('pdfjs-dist').then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href
    return lib
  })
  return pdfjsPromise
}

interface ResumePreviewProps {
  url: string
  fileName?: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

const resolveUrl = getViewableFileUrl

async function fetchPdfData(url: string): Promise<ArrayBuffer> {
  const signedUrl = await resolveUrl(url)
  const res = await fetch(signedUrl)
  if (!res.ok) throw new Error(`Fetch failed: ${res.status}`)
  return res.arrayBuffer()
}

function initialWidth(): number {
  if (typeof window === 'undefined') return 800
  return Math.max(120, Math.min(800, window.innerWidth - 32))
}

function detectMobile(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
}

async function renderPageToCanvas(
  pdf: PDFDocumentProxy,
  pageNum: number,
  canvas: HTMLCanvasElement,
  maxWidth: number,
) {
  const page = await pdf.getPage(pageNum)
  const baseViewport = page.getViewport({ scale: 1 })
  const scale = Math.min(maxWidth / baseViewport.width, 3)
  const viewport = page.getViewport({ scale })

  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.floor(viewport.width * dpr)
  canvas.height = Math.floor(viewport.height * dpr)
  canvas.style.width = `${Math.floor(viewport.width)}px`
  canvas.style.height = `${Math.floor(viewport.height)}px`

  await page.render({ canvas, viewport }).promise
}

export default function ResumePreview({ url, fileName, open, onOpenChange }: ResumePreviewProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null)
  const [renderWidth, setRenderWidth] = useState(() => initialWidth())
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const canvasContainerRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef(false)

  useEffect(() => {
    if (!open || !url) {
      setPdfData(null)
      setIsLoading(true)
      setHasError(false)
      return
    }

    abortRef.current = false
    setIsLoading(true)
    setHasError(false)
    setPdfData(null)

    fetchPdfData(url)
      .then((data) => {
        if (abortRef.current) return
        setPdfData(data)
      })
      .catch((err) => {
        console.error('PDF load failed:', err)
        if (!abortRef.current) {
          setHasError(true)
          setIsLoading(false)
        }
      })

    return () => { abortRef.current = true }
  }, [open, url])

  useEffect(() => {
    if (!container) return
    const fit = (w: number) => { if (w > 0) setRenderWidth(Math.max(120, Math.min(900, Math.floor(w) - 32))) }
    fit(container.clientWidth)
    const obs = new ResizeObserver(([entry]) => fit(entry.contentRect.width))
    obs.observe(container)
    return () => obs.disconnect()
  }, [container])

  useEffect(() => {
    if (!pdfData || !canvasContainerRef.current) return

    let cancelled = false

    const renderAll = async () => {
      const container = canvasContainerRef.current
      if (!container) return

      container.innerHTML = ''

      let pdf: PDFDocumentProxy | null = null
      try {
        const pdfjsLib = await loadPdfjs()
        pdf = await pdfjsLib.getDocument({ data: pdfData.slice(0) }).promise
      } catch {
        if (!cancelled) {
          setHasError(true)
          setIsLoading(false)
        }
        return
      }

      if (cancelled) return

      const totalPages = pdf.numPages
      const fragment = document.createDocumentFragment()

      for (let i = 1; i <= totalPages; i++) {
        if (cancelled) break
        const canvas = document.createElement('canvas')
        canvas.className = 'block mx-auto mb-2 max-w-full shadow-md rounded'
        canvas.dataset.pageNum = String(i)
        fragment.appendChild(canvas)
        try {
          await renderPageToCanvas(pdf, i, canvas, renderWidth)
        } catch (err) {
          console.warn(`Page ${i} render failed:`, err)
        }
      }

      if (!cancelled) {
        container.appendChild(fragment)
        setIsLoading(false)
      }
    }

    renderAll()

    return () => {
      cancelled = true
      if (canvasContainerRef.current) canvasContainerRef.current.innerHTML = ''
    }
  }, [pdfData, renderWidth])

  const getSignedUrl = useCallback(async (): Promise<string> => {
    return resolveUrl(url)
  }, [url])

  const isMobile = detectMobile()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-none overflow-hidden sm:max-w-[calc(100vw-2rem)] sm:!rounded-xl [&>button]:hidden"
        style={{ width: '100%', height: 'calc(100dvh - 2rem)', padding: 0, gap: 0, display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}
        showCloseButton={false}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3 py-2 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium text-foreground">
            <FileText className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate">{fileName || 'Resume'}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              size="sm"
              variant="ghost"
              className="h-9 w-9 gap-1 p-0 text-xs sm:h-7 sm:w-auto sm:px-2"
              onClick={async () => {
                const u = await getSignedUrl()
                window.open(u, '_blank', 'noopener,noreferrer')
              }}
            >
              <ExternalLink className="h-3 w-3" aria-hidden /> <span className="sr-only sm:not-sr-only">Open</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-9 w-9 gap-1 p-0 text-xs sm:h-7 sm:w-auto sm:px-2"
              onClick={async () => {
                const u = await getSignedUrl()
                const a = document.createElement('a')
                a.href = u
                a.download = fileName || 'resume.pdf'
                a.target = '_blank'
                a.rel = 'noopener noreferrer'
                document.body.appendChild(a)
                a.click()
                document.body.removeChild(a)
              }}
            >
              <Download className="h-3 w-3" aria-hidden /> <span className="sr-only sm:not-sr-only">Download</span>
            </Button>
            <IconButton label="Close preview" size="sm" variant="ghost" className="h-9 w-9 p-0 sm:h-7 sm:w-7" onClick={() => onOpenChange(false)}>
              <X className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </div>

        <div ref={setContainer} className="relative flex-1 min-h-0 overflow-auto bg-muted">
          {isLoading && !hasError && (
            <div className="absolute inset-0 flex items-center justify-center z-10 bg-muted">
              <div className="text-center">
                <BrandLoader label="Loading preview" />
                <p className="mt-3 text-sm text-muted-foreground">Loading preview...</p>
              </div>
            </div>
          )}

          {hasError && (
            <div className="flex h-full items-center justify-center">
              <div className="text-center">
                <FileText className="mx-auto h-12 w-12 text-destructive/40" />
                <p className="mt-3 text-sm font-medium text-foreground">Unable to preview file</p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  {isMobile
                    ? 'Preview is not available on this device. Tap below to open or download the file.'
                    : 'Could not load the document for preview.'}
                </p>
                <Button variant="secondary" size="sm" className="mt-4" onClick={async () => {
                  const u = await getSignedUrl()
                  window.open(u, '_blank', 'noopener,noreferrer')
                }}>
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Open in new tab
                </Button>
              </div>
            </div>
          )}

          {!hasError && (
            <div ref={canvasContainerRef} className="py-4" />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
