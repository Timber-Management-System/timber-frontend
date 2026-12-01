import localFont from 'next/font/local';

/**
 * Confirmed fonts (Font Selection, Option A), self-hosted from src/styles/fonts/*.woff2.
 * Local fonts avoid Google Fonts downloads during development and builds.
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

export const fontVariables = [heading, body, mono, sinhala, tamil]
  .map((font) => font.variable)
  .join(' ');
