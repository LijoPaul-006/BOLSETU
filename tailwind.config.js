/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#145C45',
          dark: '#0E4030',
          light: '#1B7356',
          50: '#E8F5F0',
          100: '#D1ECE1',
        },
        mint: {
          DEFAULT: '#DDEEE4',
          light: '#EDF7F1',
          dark: '#B8DEC8',
        },
        offwhite: '#F8F7F2',
        charcoal: {
          DEFAULT: '#202722',
          muted: '#526058',
          subtle: '#8C9A92',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        subtle: '0 2px 10px rgba(20, 92, 69, 0.05)',
        card: '0 4px 20px -2px rgba(20, 92, 69, 0.08)',
        float: '0 12px 32px -4px rgba(20, 92, 69, 0.16)',
        mic: '0 0 0 12px rgba(20, 92, 69, 0.15), 0 0 0 24px rgba(20, 92, 69, 0.08)',
      },
      keyframes: {
        pulseWave: {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.9' },
          '50%': { transform: 'scale(1.08)', opacity: '0.4' },
        },
        soundBar: {
          '0%, 100%': { height: '8px' },
          '50%': { height: '36px' },
        },
      },
      animation: {
        pulseWave: 'pulseWave 1.8s ease-in-out infinite',
        soundBar: 'soundBar 1s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
