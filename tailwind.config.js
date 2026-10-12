// tailwind.config.js
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}", // ensure all components are scanned
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Nunito", "sans-serif"],
        serif: ["Noto Serif", "serif"],
      },
    },
  },
  plugins: [
    require("tailwind-scrollbar-hide"),
    require('tailwind-scrollbar')({ nocompatible: true }),
  ],
};
