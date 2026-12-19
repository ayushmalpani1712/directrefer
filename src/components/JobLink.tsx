import { ExternalLink } from 'lucide-react'
import { jobLinkHost } from '@/lib/jobLink'
import { cn } from '@/lib/utils'

export function JobLink({ url, className }: { url: string | null | undefined; className?: string }) {
  const host = jobLinkHost(url)
  if (!url || !host) return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={cn('focus-ring inline-flex max-w-full items-center gap-1.5 rounded text-sm font-medium text-primary hover:underline', className)}
    >
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">Job posting · {host}</span>
    </a>
  )
}
