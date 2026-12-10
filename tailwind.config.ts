import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-chakra)", "var(--font-inter)", "sans-serif"],
      },
      colors: {
        /* Palette « néon » : remplace le gris par défaut sur tout le site. */
        gray: {
          50: "#f7f8fc",
          100: "#eef0f7",
          200: "#d5d9ea",
          300: "#c3c8dc",
          400: "#a3a9c2",
          500: "#868ca8",
          600: "#3a4060",
          700: "#2a2f45",
          800: "#181b28",
          900: "#10121b",
          950: "#07080d",
        },
        /* Accent violet néon (anciennement bleu océan). */
        ocean: {
          400: "#c4b9ff",
          500: "#a99bff",
          600: "#6d5ce8",
          700: "#5a48d6",
        },
        gold: {
          400: "#fbbf24",
          500: "#f59e0b",
          600: "#d97706",
        },
        crimson: {
          500: "#ef4444",
          600: "#dc2626",
        },
        sand: {
          100: "#fef3c7",
          200: "#fde68a",
        },
      },
      animation: {
        "fade-in": "fadeIn 0.2s ease-in-out",
        "logo-shake": "logoShake 0.45s ease-in-out",
        "logo-toast": "logoToast 2.6s ease-in-out forwards",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        logoShake: {
          "0%, 100%": { transform: "translateX(0)" },
          "20%": { transform: "translateX(-6px)" },
          "40%": { transform: "translateX(6px)" },
          "60%": { transform: "translateX(-4px)" },
          "80%": { transform: "translateX(4px)" },
        },
        logoToast: {
          "0%": { opacity: "0", transform: "translate(-50%, 1rem) scale(0.95)" },
          "10%, 80%": { opacity: "1", transform: "translate(-50%, 0) scale(1)" },
          "100%": { opacity: "0", transform: "translate(-50%, 0.5rem) scale(0.98)" },
        },
      },
      transitionDuration: {
        DEFAULT: "150ms",
      },
    },
  },
  plugins: [],
};
export default config;
