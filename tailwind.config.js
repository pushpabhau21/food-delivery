/** @type {import('tailwindcss').Config} */
// Design tokens sampled from the reference screenshots (Part B2).
// Font decision: Bricolage Grotesque (700/800) for headings + Plus Jakarta
// Sans for body — the closest free Google pairing to the heavy grotesque /
// Jakarta look in the screenshots. Kept in index.html <link> with
// preconnect + display=swap so it never silently falls back when loaded.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FBF7EF',      // page background
        primary: '#1E7A55',    // buttons, active chips, category headers
        deep: '#0E3B2E',       // cart bar, banner, info/footer panels, headings
        mint: '#E4F4EB',       // soft pills, icon tiles, active nav tab
        gold: '#C9A13B',       // cart badge, BESTSELLER text
        ink: '#1A1A1A',        // body text / page titles
        muted: '#6B7280',      // secondary grey text
        hairline: '#ECE7DC',   // hairline borders
        beige: '#FAF6EE',      // inputs + summary boxes
        disabled: '#A5CABB',   // disabled primary button
      },
      fontFamily: {
        
        sans: ['RupeeFix', '"Plus Jakarta Sans"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        display: ['RupeeFix', '"Bricolage Grotesque"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
       
      },
      borderRadius: {
        card: '28px',
        hero: '30px',
      },
      boxShadow: {
        card: '0 4px 20px rgba(14, 59, 46, 0.07)',
        bar: '0 -6px 24px rgba(14, 59, 46, 0.18)',
        pop: '0 10px 34px rgba(14, 59, 46, 0.16)',
      },
      maxWidth: {
        home: '1240px',
        narrow: '800px',
        sheet: '720px',
        wide: '1000px',
      },
      letterSpacing: {
        overline: '0.18em',
      },
    },
  },
  plugins: [],
};
