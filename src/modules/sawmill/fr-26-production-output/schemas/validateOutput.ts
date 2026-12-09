/**
 * FR-26 · Output checks. Yield and wastage come from BR-14 (yield % + wastage % = 100, output never
 * more than input); every volume is m³ on the input's bark basis (BR-15). Pure, so `node --test` runs it.
 */
import { checkYieldWastage, yieldAndWastage } from '../../../../business-rules/br-14-yield-wastage/index.ts';
import type { Message, OutputLine, ProductionOutput, WastageEntry } from '../types/index.ts';

const TOLERANCE = 0.0005; // m³

export type OutputErrors = {
  /** Output is more than input (BR-14): blocks saving. */
  banner?: Message;
  /** Output + wastage does not add up to input. */
  summary?: Message;
  badLineIds: string[];
};

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export const outputTotal = (o: ProductionOutput) =>
  round3(o.lines.reduce((sum: number, line: OutputLine) => sum + line.volumeM3, 0));

export const wastageTotal = (o: ProductionOutput) =>
  round3((Object.values(o.wastage) as WastageEntry[]).reduce((sum, entry) => sum + entry.volumeM3, 0));

/** Yield / wastage % (BR-14) for the summary. */
export const outputResults = (o: ProductionOutput) => yieldAndWastage(o.inputLog.inputVolumeM3, outputTotal(o));

export function validateOutput(o: ProductionOutput): OutputErrors {
  const errors: OutputErrors = { badLineIds: [] };
  const input = o.inputLog.inputVolumeM3;
  const output = outputTotal(o);
  const wastage = wastageTotal(o);

  o.lines.forEach((line) => {
    if (!line.species || !line.grade || !line.size.trim() || line.pieces <= 0 || line.volumeM3 <= 0) {
      errors.badLineIds.push(line.id);
    }
  });

  const rule = checkYieldWastage({ inputM3: input, outputM3: output });
  if (!rule.ok && rule.code === 'OUTPUT_EXCEEDS_INPUT') {
    errors.banner = { key: 'productionOutput.error.outputExceeds', values: { output, input } };
  } else if (Math.abs(output + wastage - input) > TOLERANCE) {
    errors.summary = {
      key: 'productionOutput.error.notBalanced',
      values: { input, expected: round3(input - output), wastage },
    };
  }
  return errors;
}

export const hasErrors = (e: OutputErrors) => Boolean(e.banner || e.summary || e.badLineIds.length > 0);
