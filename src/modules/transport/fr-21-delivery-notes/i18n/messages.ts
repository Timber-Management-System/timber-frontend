'use client';

import { useCallback } from 'react';

import type { Locale } from '@/i18n/config';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

type Dictionary = Record<string, string>;

const EN: Dictionary = {
  'fr21.breadcrumb.transport': 'Transport',
  'fr21.breadcrumb.deliveryNotes': 'Delivery notes',

  // List
  'fr21.list.title': 'Delivery notes',
  'fr21.list.empty': 'No delivery notes yet. A note is created when a trip is dispatched.',
  'fr21.col.note': 'Delivery note',
  'fr21.col.trip': 'Trip',
  'fr21.col.date': 'Date',
  'fr21.col.vehicleDriver': 'Vehicle / Driver',
  'fr21.col.route': 'Origin → Destination',
  'fr21.col.permit': 'Transport permit',
  'fr21.col.logs': 'Logs',
  'fr21.col.volume': 'Volume (m³)',
  'fr21.col.actions': 'Actions',
  'fr21.actions.open': 'Open',

  // Preview page (S-05.3)
  'fr21.preview.title': 'Delivery note {no}',
  'fr21.preview.download': 'Download PDF',
  'fr21.preview.print': 'Print',
  'fr21.preview.downloadFailed': 'The PDF could not be downloaded. Try again.',
  'fr21.preview.notFound': 'This delivery note was not found.',
  'fr21.preview.back': 'Back to delivery notes',

  // The printed document
  'fr21.doc.logo': 'LOGO',
  'fr21.doc.title': 'DELIVERY NOTE',
  'fr21.doc.date': 'Date: {date}',
  'fr21.doc.trip': 'Trip: {code}',
  'fr21.doc.from': 'From',
  'fr21.doc.to': 'To',
  'fr21.doc.transport': 'Transport',
  'fr21.doc.fellingPermit': 'Felling permit: {ref}',
  'fr21.doc.receiver': 'Receiver: {role}',
  'fr21.doc.defaultReceiver': 'Yard Manager',
  'fr21.doc.vehicle': 'Vehicle',
  'fr21.doc.driver': 'Driver',
  'fr21.doc.permit': 'Permit',
  'fr21.doc.col.no': '#',
  'fr21.doc.col.logId': 'Log ID',
  'fr21.doc.col.tree': 'Tree',
  'fr21.doc.col.species': 'Species',
  'fr21.doc.col.length': 'Length (m)',
  'fr21.doc.col.volume': 'Volume (m³)',
  'fr21.doc.total': 'Total: {count} logs · {volume} m³',
  'fr21.doc.verify': 'Scan to verify',
  'fr21.doc.verifyHint': 'Checks trip, permit and logs online',
  'fr21.doc.dispatchedBy': 'Dispatched by',
  'fr21.doc.signDriver': 'Driver',
  'fr21.doc.receivedBy': 'Received by',
};

// TODO: add Sinhala and Tamil text. Until then these fall back to English.
const SI: Dictionary = {};
const TA: Dictionary = {};

const LOCAL_MESSAGES: Record<Locale, Dictionary> = { en: EN, si: SI, ta: TA };

function formatParams(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/** FR-21 translator: uses the active WR-08 locale, falls back to English, delegates shared keys. */
export function useFr21T() {
  const locale = useLocale();
  const globalT = useT();

  return useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      if (key.startsWith('fr21.')) {
        const local = LOCAL_MESSAGES[locale]?.[key] ?? EN[key] ?? key;
        return formatParams(local, params);
      }
      return globalT(key, params);
    },
    [locale, globalT],
  );
}
