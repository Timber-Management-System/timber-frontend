/** The m³ of one piece from its dimensions in millimetres, to 4 places; the backend works it out the same way. */
export function volumeM3(thicknessMm?: number, widthMm?: number, lengthMm?: number): number | undefined {
  if (!thicknessMm || !widthMm || !lengthMm) return undefined;
  return Math.round((thicknessMm * widthMm * lengthMm) / 100_000) / 10_000;
}
