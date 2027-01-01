/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)"],
      },
      backgroundColor: {
        primary: { DEFAULT: "hsl(var(--primary-fill))" },
      },
      textColor: {
        primary: { DEFAULT: "hsl(var(--primary-ink))" },
      },
      colors: {
        border: "hsl(var(--border))",
        v3: {
          canvas: "var(--v3-canvas)",
          surface: "var(--v3-surface)",
          raised: "var(--v3-raised)",
          line: "var(--v3-line)",
          edge: "var(--v3-edge)",
          "edge-strong": "var(--v3-edge-strong)",
          ink: "var(--v3-ink)",
          mute: "var(--v3-mute)",
          faint: "var(--v3-faint)",
          brand: "var(--v3-brand)",
          "brand-hover": "var(--v3-brand-hover)",
          "brand-calm": "var(--v3-brand-calm)",
          accent: "var(--v3-accent)",
          warn: "var(--v3-warn)",
          bad: "var(--v3-bad)",
          grey: "var(--v3-grey)",
          "ink-2": "var(--v3-ink-2)",
          field: "var(--v3-field)",
          "brand-soft": "var(--v3-brand-soft)",
          ok: "var(--v3-ok)",
          "ok-soft": "var(--v3-ok-soft)",
          "warn-soft": "var(--v3-warn-soft)",
          "bad-soft": "var(--v3-bad-soft)",
        },
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          strong: "hsl(var(--primary-strong) / <alpha-value>)",
        },
        success: "hsl(var(--success) / <alpha-value>)",
        warning: "hsl(var(--warning) / <alpha-value>)",
        info: "hsl(var(--info) / <alpha-value>)",
        brand: {
          blue: "hsl(var(--brand-blue) / <alpha-value>)",
          purple: "hsl(var(--brand-purple) / <alpha-value>)",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
          foreground: "hsl(var(--destructive-foreground) / <alpha-value>)",
        },
        error: {
          DEFAULT: "hsl(var(--error) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      fontSize: {
        "2xs": ["0.75rem", { lineHeight: "1rem" }],
        "xs": ["0.8125rem", { lineHeight: "1.125rem" }],
        "body-sm": ["0.8125rem", { lineHeight: "1.25rem" }],
      },
      transitionDuration: {
        fast: "120ms",
        base: "180ms",
        slow: "220ms",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      borderRadius: {
        card: "var(--radius-card)",
        field: "var(--radius-field)",
        "3xl": "16px",
        "2xl": "12px",
        xl: "12px",
        lg: "8px",
        md: "8px",
        sm: "6px",
        xs: "4px",
      },
      spacing: {
        "4.5": "1.125rem",
        "5.5": "1.375rem",
      },
      minWidth: {
        "4.5": "1.125rem",
        "5": "1.25rem",
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-sm)",
        DEFAULT: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        xl: "var(--shadow-xl)",
        "2xl": "var(--shadow-xl)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "caret-blink": {
          "0%,70%,100%": { opacity: "1" },
          "20%,50%": { opacity: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "caret-blink": "caret-blink 1.25s ease-out infinite",
        pulse: "none",
        bounce: "none",
        ping: "none",
      },
    },
  },
  plugins: [
  require("tailwindcss-animate"),
  ({ addVariant }) => {
    addVariant("hover", "@media (hover: hover) { &:hover }");
    addVariant("group-hover", "@media (hover: hover) { &:is(:where(.group):hover *) }");
  },
],
}