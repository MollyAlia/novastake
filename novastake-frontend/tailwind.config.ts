import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          light: "#722ed1",
          dark: "#9254de",
        },
        secondary: {
          light: "#8b5cf6",
          dark: "#a78bfa",
        },
      },
    },
  },
  plugins: [],
};
export default config;

