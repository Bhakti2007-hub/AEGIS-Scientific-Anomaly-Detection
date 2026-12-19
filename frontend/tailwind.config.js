/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        aegis: {
          bg: '#171A19',
          bg2: '#1D2220',
          surface: '#242A27',
          elevated: '#2C332F',
          copper: '#C47750',
          copperHover: '#D3865F',
          citron: '#C5D66A',
          ivory: '#F0EBDD',
          sand: '#D8C9AD',
          muted: '#A3AAA2',
          border: '#414943',
          borderSoft: '#2F3632',
        },
      },
      fontFamily: {
        heading: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      backgroundImage: {
        'coord-grid':
          'linear-gradient(to right, rgba(65, 73, 67, 0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(65, 73, 67, 0.22) 1px, transparent 1px)',
        'coord-grid-fine':
          'linear-gradient(to right, rgba(65, 73, 67, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(65, 73, 67, 0.12) 1px, transparent 1px)',
      },
      backgroundSize: {
        'grid-lg': '48px 48px',
        'grid-sm': '24px 24px',
      },
      animation: {
        'pulse-line': 'pulseLine 3s ease-in-out infinite',
        'scan': 'scanMove 2.2s linear infinite',
      },
      keyframes: {
        pulseLine: {
          '0%, 100%': { opacity: '0.45' },
          '50%': { opacity: '1' },
        },
        scanMove: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(200%)' },
        },
      },
    },
  },
  plugins: [],
};
