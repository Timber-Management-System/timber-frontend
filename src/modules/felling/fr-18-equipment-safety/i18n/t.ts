'use client';

/**
 * FR-18 text comes from src/i18n/messages/{en,si,ta}.json under "equipmentSafety" (WR-08), so it follows the
 * language switch. Keys are written without the namespace:
 *   const t = useFr18T();
 *   t('equipment.editTitle', { reference: 'EQU-0001' })  →  'Edit EQU-0001'
 */
import { useCallback } from 'react';

import { useT } from '@/web-requirements/wr-08-multi-language';

export const FR18_NAMESPACE = 'equipmentSafety';

export type TranslateParams = Record<string, string | number>;
export type Fr18Translate = (key: string, params?: TranslateParams) => string;

export function useFr18T(): Fr18Translate {
  const t = useT();
  return useCallback((key, params) => t(`${FR18_NAMESPACE}.${key}`, params), [t]);
}
