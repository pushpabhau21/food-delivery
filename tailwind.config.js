/** @type {import('tailwindcss').Config} */
// Design tokens sampled from the reference screenshots (see prompt section 3.1).
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FBF7EF',      // page background
        primary: '#1F7A56',    // buttons, active chips, category headers
        deep: '#0E3B2E',       // cart bar, info/footer panels, banners
        mint: '#E3F3EA',       // soft pills, icon circles, active nav tab
        gold: '#C9A13B',       // cart badge, BESTSELLER text
        ink: '#1A1A1A',        // body text
        muted: '#6B7280',      // secondary grey text
        hairline: '#EDE6D6',   // hairline borders
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"Plus Jakarta Sans"', 'sans-serif'],
      },
      borderRadius: {
        card: '24px',
        hero: '28px',
      },
      boxShadow: {
        card: '0 4px 20px rgba(14, 59, 46, 0.07)',
        bar: '0 -6px 24px rgba(14, 59, 46, 0.18)',
      },
      maxWidth: {
        home: '1240px',
        narrow: '800px',
      },
    },
  },
  plugins: [],
};
