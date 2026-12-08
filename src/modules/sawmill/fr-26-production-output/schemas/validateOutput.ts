import type { OutputLine, ProductionOutput, WastageEntry } from '../types';

const TOLERANCE = 0.0005; // m³

export type OutputErrors = {
  banner?: string;
  summary?: string;
  badLineIds: string[];
};

export function validateOutput(o: ProductionOutput): OutputErrors {
  const errors: OutputErrors = { badLineIds: [] };
  const input: number = o.inputLog.inputVolumeM3;

  const output: number = o.lines.reduce(
    (sum: number, line: OutputLine) => sum + line.volumeM3,
    0,
  );

  const wastage: number = (Object.values(o.wastage) as WastageEntry[]).reduce(
    (sum: number, entry: WastageEntry) => sum + entry.volumeM3,
    0,
  );

  o.lines.forEach((line: OutputLine) => {
    if (
      !line.species ||
      !line.grade ||
      !line.size ||
      line.pieces <= 0 ||
      line.volumeM3 <= 0
    ) {
      errors.badLineIds.push(line.id);
    }
  });

  if (output > input + TOLERANCE) {
    errors.banner = `Output volume (${output.toFixed(3)} m³) is more than input log volume (${input.toFixed(3)} m³). Reduce output before saving.`;
    errors.summary = `Wastage lines (${wastage.toFixed(3)}) must equal Input − Output. Fix output first.`;
  } else if (Math.abs(output + wastage - input) > TOLERANCE) {
    errors.summary = `Output + wastage must equal input (${input.toFixed(3)} m³).`;
  }

  return errors;
}