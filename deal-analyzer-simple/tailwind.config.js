/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          400: "#f87045",
          500: "#c8541a",
          600: "#a84315",
        },
      },
    },
  },
  plugins: [],
};
