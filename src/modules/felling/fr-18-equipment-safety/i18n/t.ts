/**
 * Tiny translate helper for FR-18 until WR-08 picks an i18n library.
 *   t('equipment.editTitle', { reference: 'EQU-0001' })  →  'Edit EQU-0001'
 * Unknown keys return the key itself, so a missing string is visible instead of blank.
 */
import { FR18_EN } from './en';

export type TranslateParams = Record<string, string | number>;

export function t(key: string, params?: TranslateParams): string {
  let node: unknown = FR18_EN;
  for (const part of key.split('.')) {
    if (node && typeof node === 'object' && part in node) {
      node = (node as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  if (typeof node !== 'string') return key;
  if (!params) return node;
  return node.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}
