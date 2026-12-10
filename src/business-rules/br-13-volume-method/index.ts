import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-13: one log volume method, set once in master data (FR-57 volume settings, S-12.4) and
 * locked after the first log is recorded, so all figures stay comparable.
 *
 * Diameters are centimetres, lengths metres, volumes cubic metres (3 decimals).
 *   Smalian: V = (A1 + A2) / 2 x L            (A = cross-section area at each end)
 *   Huber:   V = Am x L                       (Am = area at the middle of the log)
 *   Newton:  V = (A1 + 4 x Am + A2) / 6 x L   (both ends and the middle)
 * Area A = pi x d² / 4 with d in metres. Every screen must use these functions, never its own maths.
 */
export const VOLUME_METHODS = ['SMALIAN', 'HUBER', 'NEWTON'] as const;
export type VolumeMethod = (typeof VOLUME_METHODS)[number];

const round3 = (value: number) => Math.round(value * 1000) / 1000;
const areaM2 = (diameterCm: number) => (Math.PI * (diameterCm / 100) ** 2) / 4;

export function smalianVolume(endDiameter1Cm: number, endDiameter2Cm: number, lengthM: number): number {
  return round3(((areaM2(endDiameter1Cm) + areaM2(endDiameter2Cm)) / 2) * lengthM);
}

export function huberVolume(midDiameterCm: number, lengthM: number): number {
  return round3(areaM2(midDiameterCm) * lengthM);
}

export function newtonVolume(
  endDiameter1Cm: number,
  midDiameterCm: number,
  endDiameter2Cm: number,
  lengthM: number,
): number {
  return round3(((areaM2(endDiameter1Cm) + 4 * areaM2(midDiameterCm) + areaM2(endDiameter2Cm)) / 6) * lengthM);
}

export type LogMeasurement =
  | { method: 'SMALIAN'; endDiameter1Cm: number; endDiameter2Cm: number; lengthM: number }
  | { method: 'HUBER'; midDiameterCm: number; lengthM: number }
  | {
      method: 'NEWTON';
      endDiameter1Cm: number;
      midDiameterCm: number;
      endDiameter2Cm: number;
      lengthM: number;
    };

export function logVolume(m: LogMeasurement): number {
  switch (m.method) {
    case 'SMALIAN':
      return smalianVolume(m.endDiameter1Cm, m.endDiameter2Cm, m.lengthM);
    case 'HUBER':
      return huberVolume(m.midDiameterCm, m.lengthM);
    case 'NEWTON':
      return newtonVolume(m.endDiameter1Cm, m.midDiameterCm, m.endDiameter2Cm, m.lengthM);
  }
}

/** Sizes the measurement needs, for the positive-size check. */
function measurementSizes(m: LogMeasurement): number[] {
  switch (m.method) {
    case 'SMALIAN':
      return [m.endDiameter1Cm, m.endDiameter2Cm, m.lengthM];
    case 'HUBER':
      return [m.midDiameterCm, m.lengthM];
    case 'NEWTON':
      return [m.endDiameter1Cm, m.midDiameterCm, m.endDiameter2Cm, m.lengthM];
  }
}

/** The measurement must use the method set in master data, with positive sizes. */
export function checkVolumeMethod(measurement: LogMeasurement, configured: VolumeMethod): RuleResult {
  if (measurement.method !== configured) {
    return fail('BR-13', 'WRONG_VOLUME_METHOD', 'rules.br13.wrongMethod', { used: measurement.method, configured });
  }
  if (measurementSizes(measurement).some((n) => !Number.isFinite(n) || n <= 0)) {
    return fail('BR-13', 'INVALID_MEASUREMENT', 'rules.br13.invalidMeasurement');
  }
  return pass();
}
