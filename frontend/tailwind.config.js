/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      colors: {
        ink: '#192c25',
        muted: '#526059',
        forest: '#13362d',
        'forest-hover': '#215044',
        paper: '#f8f8f3',
        line: '#dedfd5',
        lime: '#dce79e',
        sage: '#e9eee4',
        moss: '#52725a',
        olive: '#688240',
      },
    },
  },
  plugins: [],
}