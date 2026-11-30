import localFont from 'next/font/local';

/**
 * Confirmed fonts (Font Selection, Option A), **self-hosted** from src/styles/fonts/*.woff2.
 * They used to load from Google Fonts at build time: the dev server and CI needed ~20 downloads,
 * and a slow connection made `npm run dev` fail with "Can't resolve …/font/google/font".
 * Now nothing is downloaded, so `npm run dev` and `npm run build` also work offline.
 *
 * Each font exposes a CSS variable that src/styles/tokens/typography.css picks up
 * (--ff-heading, --ff-body, ...). All five are free under the SIL Open Font License.
 * Variable fonts: one file covers every weight in the range. Only the subset the app needs is kept
 * (Latin for the three Latin fonts, Sinhala, Tamil).
 *
 * Iskoola Pota (Sinhala) is a Windows system font: it cannot be bundled, so it is referenced by
 * name in --font-sinhala and Noto Sans Sinhala below is the free fallback for every other device.
 *
 * To update or add a font, download its .woff2 from fonts.google.com (or the Google Fonts CSS link)
 * into src/styles/fonts/ and add it here. Do not switch back to next/font/google without asking.
 *
 * Usage (src/app/layout.tsx):
 *   import { fontVariables } from '@/styles/fonts';
 *   <html lang={locale} className={fontVariables}>
 */
const heading = localFont({
  src: './fonts/PlusJakartaSans-latin.woff2',
  weight: '500 800',
  style: 'normal',
  variable: '--ff-heading',
  display: 'swap',
});
const body = localFont({
  src: './fonts/Inter-latin.woff2',
  weight: '400 600',
  style: 'normal',
  variable: '--ff-body',
  display: 'swap',
});
const mono = localFont({
  src: './fonts/JetBrainsMono-latin.woff2',
  weight: '400 600',
  style: 'normal',
  variable: '--ff-mono',
  display: 'swap',
});
const sinhala = localFont({
  src: './fonts/NotoSansSinhala-sinhala.woff2',
  weight: '400 700',
  style: 'normal',
  variable: '--ff-sinhala',
  display: 'swap',
});
const tamil = localFont({
  src: './fonts/NotoSansTamil-tamil.woff2',
  weight: '400 700',
  style: 'normal',
  variable: '--ff-tamil',
  display: 'swap',
});

export const fontVariables = [heading, body, mono, sinhala, tamil].map((f) => f.variable).join(' ');
