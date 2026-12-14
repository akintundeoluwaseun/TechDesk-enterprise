import preset from "../../packages/ui/tailwind-preset.js";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}", "../../packages/ui/src/**/*.{js,jsx}"],
  darkMode: "class",
  presets: [preset],
  theme: {
    extend: {},
  },
  plugins: [],
};
