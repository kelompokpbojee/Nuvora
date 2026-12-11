import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./{app,components,lib,types}/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#142B45",
          light: "#1D3C5C",
          dark: "#0D1E31",
        },
        mint: "#B8E5D2",
        emerald: {
          DEFAULT: "#20B486",
          light: "#E7F7F1",
          dark: "#178F6A",
        },
        canvas: "#F8FAFC",
        surface: "#FFFFFF",
        ink: {
          DEFAULT: "#172B3A",
          secondary: "#718096",
        },
        danger: "#E45B65",
        warning: "#E6A23C",
      },
      fontFamily: {
        sans: [
          "Plus Jakarta Sans",
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(20,43,69,0.04), 0 8px 24px rgba(20,43,69,0.06)",
        float: "0 12px 40px rgba(20,43,69,0.16)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 240ms ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
