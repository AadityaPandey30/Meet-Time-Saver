import animate from './src/styles/animate.cjs'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,tsx}', './src/overlay/**/*.html', './src/sidebar/**/*.html'],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: '#ffffff',
          sunken: '#f6f7f9',
          raised: '#ffffff',
        },
        ink: {
          DEFAULT: '#14161a',
          muted: '#5b6472',
          faint: '#8a94a3',
        },
        line: '#e4e8ee',
        brand: {
          50: '#f1f0ff',
          100: '#e5e3ff',
          200: '#cbc8ff',
          300: '#aaa6ff',
          400: '#8580f6',
          500: '#6863e8',
          600: '#5752d4',
          700: '#4842b4',
          800: '#39368f',
          900: '#2f2c70',
        },
        warn: { 50: '#fff8e6', 400: '#f0b429', 500: '#de911d', 700: '#8f5b00' },
        danger: { 50: '#fdecec', 400: '#ef5350', 500: '#e03e3e', 700: '#8f1d1d' },
        ok: { 50: '#e9f7ef', 400: '#34c77b', 500: '#22a35f', 700: '#146c3f' },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: { xl: '0.75rem', '2xl': '1rem' },
      boxShadow: {
        panel: '0 8px 24px -6px rgba(16, 24, 40, 0.18), 0 2px 6px -2px rgba(16, 24, 40, 0.1)',
        float: '0 12px 32px -8px rgba(16, 24, 40, 0.28), 0 4px 10px -4px rgba(16, 24, 40, 0.16)',
      },
      keyframes: {
        'pulse-ring': {
          '0%': { boxShadow: '0 0 0 0 rgba(224, 62, 62, 0.45)' },
          '70%': { boxShadow: '0 0 0 8px rgba(224, 62, 62, 0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(224, 62, 62, 0)' },
        },
        'slide-in': {
          from: { opacity: '0', transform: 'translateY(-6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 1.8s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-in': 'slide-in 160ms ease-out',
      },
    },
  },
  plugins: [animate],
}
