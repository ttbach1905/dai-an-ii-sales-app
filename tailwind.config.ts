import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: { extend: { colors: { navy: '#163d61', emeraldBrand: '#1d8a5e' } } },
  plugins: []
};
export default config;
