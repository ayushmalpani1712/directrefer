import { useState } from 'react'
import { companyLogo } from '@/lib/companyLogo'
import { companyMonogram } from '@/lib/companyLookup'
import { cn } from '@/lib/utils'

function trusted(url: string | null | undefined): string | null {
  return url && (url.startsWith('/api/company?logo=') || url.startsWith('/company-logos/')) ? url : null
}

export function CompanyLogo({ name, logoUrl, className }: { name: string; logoUrl?: string | null; className?: string }) {
  const src = companyLogo(name) ?? trusted(logoUrl)
  const [failed, setFailed] = useState<string | null>(null)
  if (src && failed !== src) {
    return <img src={src} alt="" width={16} height={16} loading="lazy" decoding="async" onError={() => setFailed(src)} data-company-logo="image" className={cn('inline-block size-4 shrink-0 rounded-[3px] bg-white object-contain', className)} />
  }
  return <span aria-hidden="true" data-company-logo="initials" className={cn('inline-grid size-4 shrink-0 place-items-center rounded-[3px] bg-v3-raised text-[8px] font-medium leading-none text-v3-mute', className)}>{companyMonogram(name)}</span>
}
