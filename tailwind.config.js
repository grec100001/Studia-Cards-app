/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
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
