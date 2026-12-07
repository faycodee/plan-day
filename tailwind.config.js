import { fileURLToPath } from 'node:url'

/** @type {import('tailwindcss').Config} */
// Every colour comes from a CSS variable, so a theme (src/themes.css) can change all of them at once.
const v = name => `rgb(var(--${name}) / <alpha-value>)`
const pair = name => ({ DEFAULT: v(name), soft: v(`${name}-soft`) })

export default {
  // paths next to this file, whatever folder the server is started from
  content: ['./index.html', './src/**/*.{js,jsx}'].map(p => fileURLToPath(new URL(p, import.meta.url))),
  theme: {
    extend: {
      fontFamily: {
        display: ['"Readex Pro"', '"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
        body: ['"IBM Plex Sans Arabic"', '"Readex Pro"', 'system-ui', 'sans-serif'],
      },
      colors: {
        surface: v('surface'), ink: v('ink'), muted: v('muted'), line: v('line'), sunk: v('sunk'),
        accent: pair('accent'), meal: pair('meal'), work: pair('work'), bus: pair('bus'), study: pair('study'),
        gym: pair('gym'), cook: pair('cook'), sleep: pair('sleep'), wake: pair('wake'), pro: pair('pro'),
        carb: pair('carb'), veg: pair('veg'), warn: pair('warn'), bad: v('bad'),
      },
    },
  },
  plugins: [],
}
