import * as React from 'react'
import { Button } from '@/components/ui/button'

type UiButtonProps = React.ComponentProps<typeof Button>

export interface IconButtonProps extends Omit<UiButtonProps, 'aria-label' | 'title'> {
  label: string
}

export function IconButton({ label, variant = 'ghost', size = 'icon', type = 'button', children, ...props }: IconButtonProps) {
  return (
    <Button aria-label={label} title={label} variant={variant} size={size} type={type} {...props}>
      {children}
    </Button>
  )
}
