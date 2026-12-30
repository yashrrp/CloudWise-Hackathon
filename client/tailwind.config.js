/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      colors: {
        ink: {
          950: '#050914',
          900: '#070D1C',
          850: '#0A1224',
          800: '#0D1730',
          700: '#132242',
          600: '#1B2F58',
        },
      },
      boxShadow: {
        card: '0 24px 60px -38px rgba(0, 0, 0, 0.95)',
        glow: '0 8px 26px -10px rgba(59, 130, 246, 0.55)',
      },
      keyframes: {
        rise: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fade: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
      animation: {
        rise: 'rise 0.32s ease-out both',
        fade: 'fade 0.25s ease-out both',
      },
    },
  },
  plugins: [],
};
