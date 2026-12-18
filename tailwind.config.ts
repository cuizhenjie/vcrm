import type { Config } from "tailwindcss";

/**
 * 颜色统一由 CSS 变量驱动（RGB 三元组），单一真源在 src/app/globals.css：
 * OpenDesign「Shadcn design system」token 契约 × GitHub Primer 色板。
 */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        /* shadcn/ui 语义层 */
        background: v("background"),
        foreground: v("foreground"),
        card: { DEFAULT: v("card"), foreground: v("card-foreground") },
        popover: { DEFAULT: v("popover"), foreground: v("popover-foreground") },
        primary: { DEFAULT: v("primary"), foreground: v("primary-foreground") },
        secondary: { DEFAULT: v("secondary"), foreground: v("secondary-foreground") },
        muted: { DEFAULT: v("muted"), foreground: v("muted-foreground") },
        accent: { DEFAULT: v("accent"), foreground: v("accent-foreground") },
        destructive: { DEFAULT: v("destructive"), foreground: v("destructive-foreground") },
        border: v("border"),
        input: v("input"),
        ring: v("ring"),
        chart: {
          1: v("chart-1"), 2: v("chart-2"), 3: v("chart-3"), 4: v("chart-4"), 5: v("chart-5"),
        },
        sidebar: {
          DEFAULT: v("sidebar"),
          foreground: v("sidebar-foreground"),
          primary: v("sidebar-primary"),
          "primary-foreground": v("sidebar-primary-foreground"),
          accent: v("sidebar-accent"),
          "accent-foreground": v("sidebar-accent-foreground"),
          border: v("sidebar-border"),
          ring: v("sidebar-ring"),
        },
        /* 业务别名：承接既有类名，值已统一到新 token */
        page: v("page"),
        line: v("border"),
        ink: v("foreground"),
        ink2: v("muted-foreground"),
        ink3: v("meta"),
        meta: v("meta"),
        ok: v("success"),
        /* 状态语义色：DEFAULT 为前景色，soft 为底色 */
        success: { DEFAULT: v("success"), soft: v("success-soft") },
        warn: { DEFAULT: v("warn"), soft: v("warn-soft") },
        info: { DEFAULT: v("info"), soft: v("info-soft") },
        danger: { DEFAULT: v("destructive"), soft: v("danger-soft") },
        nav: v("sidebar"),
        navhover: v("sidebar-accent"),
        navactive: v("sidebar-primary"),
      },
      borderRadius: {
        sm: "var(--od-radius-sm)",
        md: "var(--od-radius-md)",
        lg: "var(--od-radius-lg)",
        xl: "var(--od-radius-lg)",
        "2xl": "calc(var(--od-radius-lg) + 4px)",
        pill: "var(--od-radius-pill)",
      },
      fontFamily: {
        sans: ["var(--od-font-body)"],
        display: ["var(--od-font-display)"],
        mono: ["var(--od-font-mono)"],
      },
      fontSize: {
        xs: ["var(--od-text-xs)", { lineHeight: "1.4" }],
        sm: ["var(--od-text-sm)", { lineHeight: "1.45" }],
        base: ["var(--od-text-base)", { lineHeight: "var(--od-leading-body)" }],
        lg: ["var(--od-text-lg)", { lineHeight: "1.35" }],
        xl: ["var(--od-text-xl)", { lineHeight: "var(--od-leading-tight)" }],
        "2xl": ["var(--od-text-2xl)", { lineHeight: "var(--od-leading-tight)" }],
        "3xl": ["var(--od-text-3xl)", { lineHeight: "1.1" }],
        "4xl": ["var(--od-text-4xl)", { lineHeight: "1.05" }],
      },
      boxShadow: {
        ring: "var(--od-elev-ring)",
        raised: "var(--od-elev-raised)",
      },
      transitionDuration: {
        fast: "var(--od-motion-fast)",
        base: "var(--od-motion-base)",
      },
      transitionTimingFunction: {
        standard: "var(--od-ease-standard)",
      },
    },
  },
  plugins: [],
};
export default config;
