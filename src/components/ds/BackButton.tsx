import { Link, useNavigate } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'

interface BackButtonProps {
  label?: string
  to?: string
  fallback?: string
  onClick?: () => void
  className?: string
}

const backClass = 'focus-ring inline-flex items-center gap-1.5 rounded text-sm text-muted-foreground transition-colors hover:text-foreground'

export function BackButton({ label = 'Back', to, fallback = '/', onClick, className }: BackButtonProps) {
  const navigate = useNavigate()
  const content = (
    <>
      <ArrowLeft className="h-4 w-4" aria-hidden />
      {label}
    </>
  )
  if (to) return <Link to={to} className={cn(backClass, className)}>{content}</Link>
  return (
    <button
      type="button"
      onClick={onClick ?? (() => (window.history.length > 1 ? navigate(-1) : navigate(fallback)))}
      className={cn(backClass, className)}
    >
      {content}
    </button>
  )
}
