import colors from "tailwindcss/colors.js";

function themeColors(name) {
  return Object.fromEntries(Object.entries(colors[name]).map(([shade, hex]) => {
    const rgb = hex.slice(1).match(/.{2}/g).map((channel) => Number.parseInt(channel, 16)).join(" ");
    return [shade, `rgb(var(--${name}-${shade}, ${rgb}) / <alpha-value>)`];
  }));
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        gray: themeColors("gray"),
        indigo: themeColors("indigo"),
        red: themeColors("red"),
        green: themeColors("green"),
        amber: themeColors("amber"),
        blue: themeColors("blue"),
        white: "rgb(var(--foreground, 255 255 255) / <alpha-value>)",
        "on-accent": "#fff",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      animation: {
        "flip-front": "flipFront 0.4s ease forwards",
        "flip-back": "flipBack 0.4s ease forwards",
      },
      keyframes: {
        flipFront: {
          "0%": { transform: "rotateY(0deg)" },
          "100%": { transform: "rotateY(90deg)" },
        },
        flipBack: {
          "0%": { transform: "rotateY(-90deg)" },
          "100%": { transform: "rotateY(0deg)" },
        },
      },
    },
  },
  plugins: [],
};
