/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#080810",
        surface: "#0f0f1a",
        "surface-2": "#16162a",
        border: "#1e1e35",
        accent: "#e8002d",
        cyan: "#00c8ff",
        orange: "#ff6b00",
        "text-primary": "#e8e8f0",
        "text-muted": "#5a5a7a",
        "text-dim": "#2e2e4a",
        green: "#00d68f",
        "chart-grid": "#1a1a2e",
      },
      fontFamily: {
        display: ["var(--font-orbitron)", "sans-serif"],
        mono: ["var(--font-ibm-plex-mono)", "monospace"],
      },
    },
  },
  plugins: [],
}
