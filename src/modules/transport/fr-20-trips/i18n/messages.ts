'use client';

import { useCallback } from 'react';

import type { Locale } from '@/i18n/config';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

type Dictionary = Record<string, string>;

const EN: Dictionary = {
  'fr20.breadcrumb.transport': 'Transport',
  'fr20.breadcrumb.trips': 'Trips',
  'fr20.breadcrumb.new': 'New',

  // List page (S-05.1)
  'fr20.title': 'Trips',
  'fr20.actions.createTrip': 'Create trip',
  'fr20.actions.deliveryNote': 'Delivery note',
  'fr20.kpi.inTransit': 'Trips in transit',
  'fr20.kpi.delivered': 'Delivered (month)',
  'fr20.kpi.discrepancies': 'Discrepancies',
  'fr20.kpi.logsInTransit': 'Logs in transit',
  'fr20.filter.search': 'Search',
  'fr20.filter.searchPlaceholder': 'Trip, vehicle, driver',
  'fr20.filter.status': 'Status',
  'fr20.filter.origin': 'Origin',
  'fr20.filter.date': 'Date',
  'fr20.filter.allStatuses': 'All',
  'fr20.filter.allOrigins': 'All',
  'fr20.filter.allDates': 'All dates',
  'fr20.filter.thisWeek': 'This week',
  'fr20.filter.thisMonth': 'This month',
  'fr20.filter.empty': 'No trips match the selected filters.',
  'fr20.status.PLANNED': 'Planned',
  'fr20.status.IN_TRANSIT': 'In transit',
  'fr20.status.DISCREPANCY': 'Discrepancy',
  'fr20.status.DELIVERED': 'Delivered',
  'fr20.col.trip': 'Trip',
  'fr20.col.vehicle': 'Vehicle',
  'fr20.col.driver': 'Driver',
  'fr20.col.route': 'Origin → Destination',
  'fr20.col.permit': 'Transport permit',
  'fr20.col.logs': 'Logs',
  'fr20.col.volume': 'Volume',
  'fr20.col.departed': 'Departed',
  'fr20.col.status': 'Status',
  'fr20.col.actions': 'Actions',
  'fr20.showing': 'Showing {from}–{to} of {total}',

  // Create trip page (S-05.2)
  'fr20.new.title': 'Create trip',
  'fr20.new.cancel': 'Cancel',
  'fr20.new.save': 'Save',
  'fr20.new.dispatch': 'Dispatch trip',
  'fr20.new.noAccess': 'You do not have permission to create trips.',
  'fr20.details.title': 'Trip details',
  'fr20.field.tripNo': 'Trip no',
  'fr20.field.tripNoAuto': '{code} (auto)',
  'fr20.field.vehicle': 'Vehicle',
  'fr20.field.driver': 'Driver',
  'fr20.field.departure': 'Departure',
  'fr20.field.origin': 'Origin',
  'fr20.field.destination': 'Destination',
  'fr20.field.permit': 'Transport permit',
  'fr20.field.deliveryNote': 'Delivery note',
  'fr20.field.deliveryNoteAuto': '{no} (created on dispatch)',
  'fr20.field.select': 'Select…',
  'fr20.option.vehicle': '{reg} · {tons} t',
  'fr20.option.vehicleService': '{reg} · {tons} t · service overdue',
  'fr20.option.driverValid': '{name} · licence valid',
  'fr20.option.driverExpired': '{name} · licence expired',
  'fr20.option.permit': '{id} (valid until {date})',
  'fr20.noPermits': 'No active transport permit is available.',

  'fr20.load.title': 'Load logs',
  'fr20.load.scanner': 'Camera QR scanner (WR-04)',
  'fr20.load.scannerPending': 'Connected when the QR scanner (WR-04) is ready.',
  'fr20.load.scanButton': 'Scan log QR',
  'fr20.load.typeLabel': 'Log ID (scan or type)',
  'fr20.load.add': 'Add',
  'fr20.load.fromList': 'Add from list',
  'fr20.load.notFound': 'This log is not available. It may not exist or is already on a trip.',
  'fr20.load.alreadyAdded': 'This log is already loaded.',

  'fr20.logs.title': 'Logs loaded',
  'fr20.logs.hint': 'Scan QR tags or add from list',
  'fr20.logs.col.logId': 'Log ID',
  'fr20.logs.col.tree': 'Tree',
  'fr20.logs.col.permit': 'Permit',
  'fr20.logs.col.species': 'Species',
  'fr20.logs.col.volume': 'Volume (m³)',
  'fr20.logs.remove': 'Remove {id}',
  'fr20.logs.empty': 'No logs loaded yet.',
  'fr20.logs.total': '{count} logs · {volume} m³',
  'fr20.logs.invalidPermit': 'felling permit not valid',

  'fr20.checks.title': 'Dispatch checks',
  'fr20.checks.permit': 'Transport permit valid',
  'fr20.checks.licence': 'Driver licence valid',
  'fr20.checks.service': 'Vehicle service up to date',
  'fr20.checks.logs': 'All logs linked to a valid felling permit',
  'fr20.checks.note': 'NOTE - BR-04: Dispatch stays disabled until all checks pass.',

  'fr20.error.vehicleRequired': 'Select a vehicle.',
  'fr20.error.driverRequired': 'Select a driver.',
  'fr20.error.departureRequired': 'Enter the departure date and time.',
  'fr20.error.originRequired': 'Select the origin.',
  'fr20.error.destinationRequired': 'Select the destination.',
  'fr20.error.sameLocation': 'Origin and destination must be different.',
  'fr20.error.permitRequired': 'Select a transport permit to dispatch.',
  'fr20.error.logsRequired': 'Load at least one log to dispatch.',
  // Refusals from the server (it repeats every check)
  'fr20.failure.VEHICLE_OR_DRIVER_NOT_FOUND':
    'The vehicle or driver is no longer on the register. Reload and choose again.',
  'fr20.failure.LOG_UNAVAILABLE': 'These logs can no longer be loaded (moved on or on another trip): {logs}.',
  'fr20.failure.DISPATCH_CHECKS_FAILED': 'Dispatch refused: {reason}.',
  'fr20.failure.UNKNOWN_SITE': 'The origin site was not found.',
  'fr20.failure.PERMIT_NOT_FOUND': 'The transport permit was not found.',
};

// TODO: add Sinhala and Tamil text. Until then these fall back to English.
const SI: Dictionary = {};
const TA: Dictionary = {};

const LOCAL_MESSAGES: Record<Locale, Dictionary> = { en: EN, si: SI, ta: TA };

function formatParams(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/** FR-20 translator: uses the active WR-08 locale, falls back to English, delegates shared keys. */
export function useFr20T() {
  const locale = useLocale();
  const globalT = useT();

  return useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      if (key.startsWith('fr20.')) {
        const local = LOCAL_MESSAGES[locale]?.[key] ?? EN[key] ?? key;
        return formatParams(local, params);
      }
      return globalT(key, params);
    },
    [locale, globalT],
  );
}
