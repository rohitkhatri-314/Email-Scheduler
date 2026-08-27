/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#00A63E', dark: '#008F35', light: '#E3F3E7', lighter: '#F3FAF5' },
        canvas: '#F4F5F7',
      },
    },
  },
  plugins: [],
};
