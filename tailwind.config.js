/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // ------------------------------------------------------------
        // Design system EscalaFácil (docs redis/escalaf_cil_design_system.md)
        // ------------------------------------------------------------
        success: "#10B981",
        whatsapp: {
          DEFAULT: "#25d366",
          dark: "#128c4a",
        },
        navy: {
          800: "#172233",
        },
        // ------------------------------------------------------------
        // Tematizáveis: consomem --ef-* (trocados por html[data-theme]).
        // Uso: bg-ef-card, text-ef-text, border-ef-border...
        // ------------------------------------------------------------
        "ef-bg": "var(--ef-bg)",
        "ef-card": "var(--ef-card)",
        "ef-card-hover": "var(--ef-card-hover)",
        "ef-tile": "var(--ef-tile)",
        "ef-tile-high": "var(--ef-tile-high)",
        "ef-tile-highest": "var(--ef-tile-highest)",
        "ef-hover": "var(--ef-hover)",
        "ef-border": "var(--ef-border)",
        "ef-text": "var(--ef-text)",
        "ef-text-2": "var(--ef-text-2)",
        "ef-muted": "var(--ef-muted)",
        "ef-faint": "var(--ef-faint)",
        "ef-accent": "var(--ef-accent)",
        "ef-accent-strong": "var(--ef-accent-strong)",
        "ef-accent-soft": "var(--ef-accent-soft)",
        "ef-accent-ink": "var(--ef-accent-ink)",
        "ef-secondary-container": "var(--ef-secondary-container)",
        "ef-on-secondary-container": "var(--ef-on-secondary-container)",
        "ef-danger": "var(--ef-danger)",
        "ef-danger-soft": "var(--ef-danger-soft)",
        "ef-danger-ink": "var(--ef-danger-ink)",
        "ef-warn-soft": "var(--ef-warn-soft)",
        "ef-warn-ink": "var(--ef-warn-ink)",
        "ef-ok-soft": "var(--ef-ok-soft)",
        "ef-ok-ink": "var(--ef-ok-ink)",
      },
      fontFamily: {
        sans: ["Instrument Sans", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
        display: ["Wix Madefor Display", "Instrument Sans", "system-ui", "sans-serif"],
      },
      borderRadius: {
        // espelha --ef-r-* do src/index.css
        card: "20px",
        input: "14px",
        tile: "14px",
        row: "10px",
      },
      fontSize: {
        // Escala do design system (Wix Madefor Display / Instrument Sans)
        "headline-lg": ["24px", { lineHeight: "30px", letterSpacing: "-0.3px", fontWeight: "700" }],
        "headline-md": ["20px", { lineHeight: "26px", letterSpacing: "-0.2px", fontWeight: "600" }],
        "title-md": ["16px", { lineHeight: "22px", letterSpacing: "-0.1px", fontWeight: "600" }],
      },
      transitionDuration: {
        "state-change": "120ms",
      },
      transitionTimingFunction: {
        "state-change": "ease-out",
      },
      spacing: {
        "page-margin": "16px",
      },
    },
  },
  plugins: [],
}
