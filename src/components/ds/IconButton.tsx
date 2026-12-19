import { Button, type ButtonProps } from './Button'

export interface IconButtonProps extends Omit<ButtonProps, 'aria-label' | 'title'> {
  label: string
}

export function IconButton({ label, variant = 'ghost', size = 'icon', children, ...props }: IconButtonProps) {
  return (
    <Button aria-label={label} title={label} variant={variant} size={size} {...props}>
      {children}
    </Button>
  )
}
