import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold outline-none transition-[transform,box-shadow,opacity,background-color,border-color,color] duration-150 ease-out active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 focus-visible:ring-[3px] focus-visible:ring-[color-mix(in_srgb,var(--agri-primary)_28%,transparent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--agri-surface)] aria-invalid:ring-destructive/25 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--brand-blue)] text-white shadow-sm hover:shadow-[var(--agri-button-hover-shadow)] hover:opacity-100 lg:hover:opacity-100",
        destructive:
          "bg-destructive text-white shadow-sm hover:bg-destructive/90 hover:shadow-[var(--agri-button-hover-shadow)] focus-visible:ring-destructive/30 dark:bg-destructive/60 dark:focus-visible:ring-destructive/35",
        outline:
          "border-[color:var(--button-muted-border)] bg-[var(--button-muted-bg)] text-[var(--button-muted-text)] shadow-xs hover:bg-[var(--button-muted-hover-bg)] hover:text-[var(--button-muted-text)] hover:shadow-[var(--agri-button-hover-shadow)]",
        secondary:
          "bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80 hover:shadow-[var(--agri-button-hover-shadow)]",
        ghost:
          "shadow-none hover:bg-accent hover:text-accent-foreground active:scale-100 dark:hover:bg-accent/50",
        link: "shadow-none active:scale-100 text-primary underline-offset-4 hover:underline",
        // Variantele kitului (tokeni canonici, docs/redesign/tokens.md). Cele de mai sus rămân pentru modulele nerefăcute.
        primary:
          "bg-primary text-primary-contrast shadow-none hover:opacity-95 active:opacity-90",
        neutral:
          "border-2 border-border bg-surface text-fg shadow-none hover:bg-surface-muted",
        danger:
          "bg-danger text-primary-contrast shadow-none hover:opacity-95 active:opacity-90",
        quiet:
          "bg-transparent text-fg shadow-none hover:bg-surface-muted active:scale-100",
      },
      size: {
        default: "h-10 px-4 py-2 has-[>svg]:px-3.5",
        xs: "h-6 gap-1 rounded-lg px-2 text-xs font-medium has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1.5 rounded-xl px-3.5 has-[>svg]:px-3",
        lg: "h-11 rounded-xl px-6 has-[>svg]:px-4",
        icon: "size-10 rounded-xl",
        "icon-xs": "size-7 rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9 rounded-xl",
        "icon-lg": "size-10 rounded-xl",
        // Mărimile kitului: urmează --touch-control-h / --touch-control-h-lg (densitate, vizibilitate ridicată).
        // De la 1024 px (promptul 38) mărimile de telefon trec la cele de desktop, doar prin `lg:`: sub 1024 nu se schimbă nimic.
        // `touch` = controlul de 32 px, `touch-lg` = butonul principal din panouri și foi (36 px), `icon-touch` = iconița de 32 px.
        touch:
          "h-touch rounded-box px-5 text-[17px] font-bold has-[>svg]:px-4 [&_svg:not([class*='size-'])]:size-5 lg:h-d-control lg:gap-1.5 lg:rounded-d lg:px-3 lg:text-d-baza lg:font-semibold lg:active:scale-100 lg:has-[>svg]:px-2.5 lg:[&_svg:not([class*='size-'])]:size-d-icon",
        "touch-lg":
          "h-touch-lg rounded-box px-6 text-[17px] font-extrabold has-[>svg]:px-5 [&_svg:not([class*='size-'])]:size-5 lg:h-d-principal lg:gap-1.5 lg:rounded-d lg:px-4 lg:text-d-baza lg:font-bold lg:active:scale-100 lg:has-[>svg]:px-3.5 lg:[&_svg:not([class*='size-'])]:size-d-icon",
        "icon-touch": "size-touch rounded-full [&_svg:not([class*='size-'])]:size-5 lg:size-d-control lg:rounded-d lg:active:scale-100 lg:[&_svg:not([class*='size-'])]:size-4",
        // Desktop (promptul 37, §1): 32 px, text 13.5 px; acțiunea principală tot 32 px, diferențiată prin culoare.
        d: "h-d-control gap-1.5 rounded-d px-3 text-d-baza font-semibold active:scale-100 has-[>svg]:px-2.5 [&_svg:not([class*='size-'])]:size-d-icon",
        "d-icon": "size-d-control rounded-d active:scale-100 [&_svg:not([class*='size-'])]:size-4",
      },
    },
    compoundVariants: [
      // Pe desktop bordura butonului neutru are 1 px (prototipul 37).
      { variant: "neutral", size: ["d", "d-icon"], class: "border" },
      { variant: "neutral", size: ["touch", "touch-lg", "icon-touch"], class: "lg:border" },
    ],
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
    /** Arată rotița și blochează butonul cât durează acțiunea. */
    loading?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={loading ? true : disabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {children}
        </>
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
