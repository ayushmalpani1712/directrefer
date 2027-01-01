import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "tap-target inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-semibold transition-[color,background-color,border-color,transform] duration-fast active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-v3-brand",
  {
    variants: {
      variant: {
        default:
          "bg-v3-brand text-white hover:bg-v3-brand-hover",
        destructive:
          "border border-v3-edge bg-v3-canvas text-v3-bad shadow-xs hover:border-v3-bad hover:bg-v3-bad-soft",
        outline:
          "border border-v3-edge bg-v3-canvas text-foreground shadow-xs hover:border-v3-field hover:bg-v3-grey",
        secondary:
          "border border-v3-edge bg-v3-canvas text-foreground shadow-xs hover:border-v3-field hover:bg-v3-grey",
        ghost:
          "text-v3-mute hover:bg-v3-raised hover:text-foreground",
        link:
          "text-v3-mute underline decoration-v3-edge underline-offset-4 hover:text-foreground hover:decoration-v3-edge-strong",
      },
      size: {
        default: "h-10 px-4 py-2 has-[>svg]:px-3",
        sm: "h-9 gap-1.5 px-3 text-sm has-[>svg]:px-2.5",
        lg: "h-11 px-5 text-sm has-[>svg]:px-4",
        icon: "size-10",
        "icon-sm": "size-9",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    loading?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }), loading && "[&>svg:not(.animate-spin)]:hidden")}
      disabled={asChild ? disabled : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? children : (
        <>
          {loading && <Loader2 className="animate-spin" aria-hidden />}
          {children}
        </>
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
