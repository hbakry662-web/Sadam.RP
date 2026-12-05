import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EEF5F1',
          100: '#D8EAE0',
          200: '#B3D5C3',
          300: '#84B99F',
          400: '#4F9A78',
          500: '#247A5A',
          600: '#1B684C',
          700: '#145C43',
          800: '#104534',
          900: '#0B3327',
        },
        gold: {
          400: '#E3C98D',
          500: '#D5B46A',
          600: '#B99A4F',
          700: '#967C3B',
        },
        ink: {
          50: '#F7F8F5',
          100: '#EFF1EC',
          200: '#E2E5DE',
          300: '#C9CFC4',
          400: '#9BA398',
          500: '#6E776C',
          600: '#4C544B',
          700: '#3A413A',
          800: '#2B322C',
          900: '#24332C',
        },
        danger: { 50: '#FDF1EF', 500: '#C25A45', 600: '#A94834', 700: '#8C3A29' },
        info: { 50: '#EEF4FA', 500: '#3E6E9E', 600: '#2F5A85' },
        ok: { 50: '#EDF7F0', 500: '#2E8B62', 600: '#247451' },
        warn: { 50: '#FCF6EC', 500: '#B98A2E', 600: '#9A7124' },
        surface: '#FFFFFF',
      },
      fontFamily: {
        sans: ['"Cairo Variable"', 'Cairo', 'Tajawal', 'system-ui', 'sans-serif'],
        quran: ['Amiri', '"Times New Roman"', 'serif'],
      },
      borderRadius: { xl: '1rem', '2xl': '1.25rem' },
      boxShadow: {
        soft: '0 1px 2px rgba(36,51,44,.05), 0 4px 16px -4px rgba(36,51,44,.08)',
        pop: '0 4px 24px -6px rgba(20,92,67,.25)',
      },
    },
  },
  plugins: [],
};
export default config;
