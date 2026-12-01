import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#16A34A", // aksen hijau lembut
          soft: "#DCFCE7", // hijau muda (sekunder)
          dark: "#15803D",
        },
        canvas: "#F8FAFC", // latar belakang
        surface: "#FFFFFF", // warna utama
        ink: {
          DEFAULT: "#1E293B", // teks
          muted: "#64748B",
        },
        line: "#E2E8F0",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "slide-in": { from: { transform: "translateX(100%)" }, to: { transform: "translateX(0)" } },
        "slide-in-left": { from: { transform: "translateX(-100%)" }, to: { transform: "translateX(0)" } },
        "slide-up": {
          from: { transform: "translateY(24px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fade-in .15s ease-out",
        "slide-in": "slide-in .22s ease-out",
        "slide-in-left": "slide-in-left .22s ease-out",
        "slide-up": "slide-up .2s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
