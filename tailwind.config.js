const color = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // Die Werte stehen in src/styles/global.css; jedes Spiel setzt dort seine eigenen
      colors: {
        bg: color('bg'),
        panel: color('panel'),
        line: color('line'),
        fg: color('fg'),
        muted: color('muted'),
        accent: color('accent'),
        'on-accent': color('on-accent'),
        go: 'rgb(23 122 67 / <alpha-value>)',
        signal: 'rgb(245 196 48 / <alpha-value>)',
        stop: 'rgb(196 40 32 / <alpha-value>)',
        dark: color('bg'),
      },
      fontFamily: {
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        display: ['var(--display)', '"Barlow Condensed"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
