/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: 'rgb(var(--brand-primary-rgb, 26 54 93) / <alpha-value>)',
          navyDark: 'rgb(var(--brand-primary-dark-rgb, 15 35 66) / <alpha-value>)',
          navyLight: 'rgb(var(--brand-primary-light-rgb, 42 74 127) / <alpha-value>)',
          gold: 'rgb(var(--brand-accent-rgb, 217 119 6) / <alpha-value>)',
          goldLight: 'rgb(var(--brand-accent-light-rgb, 245 158 11) / <alpha-value>)',
          goldSoft: '#FEF3C7',
          cream: '#F8FAFC',
          surface: '#FFFFFF',
        },
      },
      fontFamily: {
        serif: ['Merriweather', 'Georgia', 'serif'],
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
