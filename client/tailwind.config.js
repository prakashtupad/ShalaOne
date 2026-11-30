/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: 'var(--brand-primary, #1A365D)',
          'primary-dark': 'var(--brand-primary-dark, #0F2342)',
          'primary-light': 'var(--brand-primary-light, rgba(26, 54, 93, 0.09))',
          'on-primary': 'var(--brand-on-primary, #FFFFFF)',
          accent: 'var(--brand-accent, #D97706)',
          'accent-dark': 'var(--brand-accent-dark, #B45309)',
          'accent-light': 'var(--brand-accent-light, rgba(217, 119, 6, 0.12))',
          'on-accent': 'var(--brand-on-accent, #FFFFFF)',
          navy: 'rgb(var(--brand-primary-rgb, 26 54 93) / <alpha-value>)',
          navyDark: 'rgb(var(--brand-primary-dark-rgb, 15 35 66) / <alpha-value>)',
          navyLight: 'rgb(var(--brand-primary-light-rgb, 42 74 127) / <alpha-value>)',
          gold: 'rgb(var(--brand-accent-rgb, 217 119 6) / <alpha-value>)',
          goldLight: 'rgb(var(--brand-accent-light-rgb, 245 158 11) / <alpha-value>)',
          goldSoft: '#FEF3C7',
          cream: 'var(--brand-surface, #F8FAFC)',
          surface: 'var(--brand-surface, #F8FAFC)',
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
