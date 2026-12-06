import { EmptyState as KitEmptyState } from "@/components/ui-kit"
import type { LucideIcon } from "lucide-react"

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description: string
  action?: { label: string; onClick?: () => void; href?: string }
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <KitEmptyState
      icon={icon}
      title={title}
      description={description}
      className={className}
      primaryCtaLabel={action?.label}
      primaryCtaHref={action?.href}
      onPrimaryCtaClick={action?.onClick}
      bordered={false}
    />
  )
}
