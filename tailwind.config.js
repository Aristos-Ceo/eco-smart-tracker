/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#174B35',
        leaf: '#26734D',
        mint: '#B5E8C8',
        navy: '#152A35',
        surface: '#F7F9F7',
        ink: '#172820',
        muted: '#718078',
        line: '#E7ECE8',
        warn: '#E6A23C',
        danger: '#D9534F',
        success: '#249B68',
      },
      fontFamily: {
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: { card: '0 1px 2px rgba(23,40,32,0.05)' },
    },
  },
  plugins: [],
};
