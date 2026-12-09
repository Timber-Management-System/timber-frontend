'use client';

import { useCallback } from 'react';

import type { Locale } from '@/i18n/config';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

type Dictionary = Record<string, string>;

const EN: Dictionary = {
  'fr22.breadcrumb.transport': 'Transport',
  'fr22.breadcrumb.title': 'Arrival & Reconciliation',
  'fr22.title': 'Checkpoints, Arrival & Log Reconciliation',
  'fr22.description':
    'Track transit checkpoints, confirm sawmill arrivals, and reconcile loaded manifests against QR yard scans (BR-11).',

  'fr22.view.checkpoints': 'Checkpoints & Arrival Tracking',
  'fr22.view.reconciliation': 'Loaded vs Received Reconciliation',

  'fr22.actions.exportCsv': 'Export',
  'fr22.actions.exportReport': 'Export Report',
  'fr22.actions.confirmArrival': 'Confirm Arrival',
  'fr22.actions.logCheckpoint': 'Log Checkpoint',
  'fr22.actions.logCheckpointPass': 'Log Checkpoint Pass',
  'fr22.actions.reconcile': 'Reconcile',
  'fr22.actions.viewRoute': 'View Route',
  'fr22.actions.receipt': 'Receipt',
  'fr22.actions.backToTrips': 'Back to Trips',
  'fr22.actions.scanQr': 'Scan QR',
  'fr22.actions.markMatched': 'Mark as Reconciled & Matched',
  'fr22.actions.submitFlag': 'Submit & Flag Investigation',
  'fr22.actions.toggleMatch': 'Mark Scanned',
  'fr22.actions.toggleMissing': 'Mark Missing',

  'fr22.kpi.activeTrips': 'Active Trips in Transit',
  'fr22.kpi.activeTripsHint': '{count} currently on route',
  'fr22.kpi.arrivedToday': 'Arrived Today',
  'fr22.kpi.arrivedTodayHint': '{pending} awaiting reconciliation',
  'fr22.kpi.discrepancyAlerts': 'Discrepancy Alerts',
  'fr22.kpi.discrepancyHint': 'BR-11 investigation flags · {ref}',
  'fr22.kpi.discrepancyNone': 'All trips within tolerance',
  'fr22.kpi.matched': 'Matched Reconciliations',
  'fr22.kpi.matchedHint': '{rate}% on-time arrival rate',

  'fr22.tabs.all': 'All Trips',
  'fr22.tabs.IN_TRANSIT': 'In Transit',
  'fr22.tabs.ARRIVED_PENDING': 'Arrived - Pending Check',
  'fr22.tabs.DISCREPANCY_FLAGGED': 'Discrepancy Flagged',
  'fr22.tabs.RECONCILED_MATCHED': 'Reconciled & Matched',

  'fr22.filter.searchPlaceholder': 'Search trip ID, vehicle, driver, permit…',
  'fr22.filter.allRoutes': 'All Routes',
  'fr22.filter.today': 'Today',
  'fr22.filter.last7Days': 'Last 7 Days',
  'fr22.filter.allDates': 'All Dates',
  'fr22.filter.empty': 'No transport trips match the selected filters.',

  'fr22.table.tripId': 'Trip ID',
  'fr22.table.vehicleDriver': 'Vehicle & Driver',
  'fr22.table.route': 'Route',
  'fr22.table.permitRef': 'Permit Ref',
  'fr22.table.checkpoints': 'Checkpoints Progress',
  'fr22.table.logs': 'Logs (Loaded / Recv)',
  'fr22.table.status': 'Status',
  'fr22.table.action': 'Action',
  'fr22.table.logsMatched': '{loaded} / {received} Matched',
  'fr22.table.logsMissing': '{loaded} / {received} ({missing} Missing)',
  'fr22.table.logsInTransit': '{loaded} / -',

  'fr22.status.IN_TRANSIT': 'In Transit',
  'fr22.status.ARRIVED_PENDING': 'Arrived · Pending Check',
  'fr22.status.ARRIVED_DISCREPANCY': 'Arrived · Discrepancy',
  'fr22.status.DISCREPANCY_FLAGGED': 'Flagged for Investigation',
  'fr22.status.RECONCILED_MATCHED': 'Reconciled & Matched',

  'fr22.cp.origin': 'Origin',
  'fr22.cp.cp1': 'CP 1',
  'fr22.cp.cp2': 'CP 2',
  'fr22.cp.sawmill': 'Sawmill',
  'fr22.cp.completed': 'Completed',
  'fr22.cp.passedAt': 'Passed',
  'fr22.cp.activeNow': 'Active Checkpoint',
  'fr22.cp.pending': 'Pending',

  'fr22.trail.eyebrow': 'Selected Trip Audit Trail',
  'fr22.trail.title': 'Trip Details & Chain of Custody - {tripCode} ({vehicle})',
  'fr22.trail.permit': 'Transit Permit: {permit}',
  'fr22.trail.officer': 'Officer',
  'fr22.trail.gps': 'GPS / Gate',
  'fr22.trail.note': 'Note',
  'fr22.trail.openReconciliation': 'Open Log Reconciliation',

  'fr22.recon.title': 'Loaded vs Received Reconciliation - {tripCode}',
  'fr22.recon.tripId': 'Trip ID',
  'fr22.recon.vehicle': 'Vehicle',
  'fr22.recon.driver': 'Driver',
  'fr22.recon.permit': 'Transport Permit',
  'fr22.recon.routeOrigin': 'Route & Origin',
  'fr22.recon.arrivalTime': 'Arrival Time',
  'fr22.recon.pendingArrival': 'In Transit (Not Arrived)',
  'fr22.recon.receiver': 'Sawmill Receiver',
  'fr22.recon.pendingReceiver': 'Awaiting Yard Check-in',

  'fr22.recon.card.loaded': 'Total Loaded Logs',
  'fr22.recon.card.loadedUnit': 'LOGS',
  'fr22.recon.card.loadedSub': '{vol} m³ total volume · {origin}',
  'fr22.recon.card.received': 'Total Received (QR Scanned)',
  'fr22.recon.card.receivedUnit': 'LOGS VERIFIED',
  'fr22.recon.card.receivedSub': '{vol} m³ physical gate verification',
  'fr22.recon.card.variance': 'Variance / Discrepancy',
  'fr22.recon.card.actionRequired': 'ACTION REQUIRED',
  'fr22.recon.card.withinTolerance': 'WITHIN TOLERANCE',
  'fr22.recon.card.missingText': 'Logs Missing ({vol} m³)',
  'fr22.recon.card.matchedText': 'Logs Matched (0.00 m³)',
  'fr22.recon.card.exceedsTolerance': 'Exceeds BR-11 tolerance - Investigation required',
  'fr22.recon.card.passesTolerance': 'Matches within BR-11 tolerance ({maxMissing} missing allowed)',

  'fr22.recon.manifestTitle': 'Loaded Logs Manifest',
  'fr22.recon.manifestSearch': 'Filter loaded logs (ID or species)…',
  'fr22.recon.col.logId': 'Log ID',
  'fr22.recon.col.species': 'Species',
  'fr22.recon.col.volume': 'Volume',
  'fr22.recon.col.tagStatus': 'Tag Status',
  'fr22.recon.tag.verified': 'Tagged & Verified',
  'fr22.recon.tag.missing': 'Missing at Arrival',
  'fr22.recon.showing': 'Showing {from}–{to} of {total} logs',

  'fr22.recon.qrTitle': 'Sawmill QR Scan Verification',
  'fr22.recon.qrItems': '{count} Scanned',
  'fr22.recon.qrSummary': '{received} / {loaded} Scanned',
  'fr22.recon.qrPlaceholder': 'Scan or enter Log QR ID… (e.g. LOG-042)',
  'fr22.recon.qrNotFound': 'Log ID "{logId}" is not on the loaded manifest for {tripCode}.',
  'fr22.recon.qrAlreadyScanned': 'Log {logId} was already verified at the sawmill gate.',
  'fr22.recon.qrScanSuccess': 'QR verified for {logId}. Reconciliation counts updated.',
  'fr22.recon.col.scanTime': 'Scan Time',
  'fr22.recon.col.scanStatus': 'Status',
  'fr22.recon.status.missingBtn': 'MISSING · NOT SCANNED',
  'fr22.recon.status.matchedBtn': 'Matched',

  'fr22.br11.title': 'BR-11 Transport Tolerance & Sign-Off',
  'fr22.br11.failTitle': 'Flagged for Investigation - BR-11 Tolerance Exceeded',
  'fr22.br11.failDetail':
    '{missing} missing log(s) ({ids}) representing {vol} m³ variance ({pct}%). An investigation category and detailed note are required before submitting.',
  'fr22.br11.passTitle': 'BR-11 Check Passed - Within Allowed Tolerance',
  'fr22.br11.passDetail':
    'All {loaded} loaded logs ({vol} m³) are accounted for at the sawmill gate. You may complete reconciliation.',
  'fr22.br11.notArrivedNotice':
    'Arrival confirmation is required before final reconciliation can be submitted. Confirm arrival first or pre-inspect the manifest below.',
  'fr22.br11.categoryLabel': 'Discrepancy Category',
  'fr22.br11.cat.MISSING_IN_TRANSIT': 'Missing in Transit',
  'fr22.br11.cat.QR_DAMAGED': 'QR Tag Unreadable / Damaged',
  'fr22.br11.cat.VOLUME_MISMATCH': 'Volume Measurement Mismatch',
  'fr22.br11.cat.OTHER': 'Other Exception',
  'fr22.br11.noteLabel': 'Investigation Note / Reason',
  'fr22.br11.noteOptionalLabel': 'Reconciliation Remarks (Optional)',
  'fr22.br11.notePlaceholder': 'Describe checkpoint findings, driver explanation, or yard supervisor verification…',
  'fr22.br11.noteRequiredError': 'Investigation note is required when BR-11 tolerance is exceeded.',
  'fr22.br11.noteMinLengthError': 'Please enter at least 10 characters explaining the discrepancy.',
  'fr22.br11.submittedBanner': 'Reconciliation report recorded for {tripCode}.',
  'fr22.br11.alreadySubmitted': 'Reconciled on {date} by {user}',

  'fr22.dialog.cp.eyebrow': 'Transit Checkpoint',
  'fr22.dialog.cp.title': 'Log Checkpoint Pass - {tripCode}',
  'fr22.dialog.cp.desc': 'Record gate verification and advance the trip along its permitted route.',
  'fr22.dialog.cp.checkpointName': 'Active Checkpoint',
  'fr22.dialog.cp.officer': 'Checkpoint Officer Name',
  'fr22.dialog.cp.officerPlaceholder': 'e.g. R. Jayasinghe (Forest Guard)',
  'fr22.dialog.cp.gps': 'GPS / Gate Reference',
  'fr22.dialog.cp.gpsPlaceholder': 'e.g. 6.3412° N, 80.5621° E',
  'fr22.dialog.cp.note': 'Inspection Note (Seal & Load Check)',
  'fr22.dialog.cp.notePlaceholder': 'Timber seal intact, permit verified',
  'fr22.dialog.cp.submit': 'Confirm Checkpoint Pass',

  'fr22.dialog.arr.eyebrow': 'Sawmill Gate',
  'fr22.dialog.arr.title': 'Confirm Sawmill Arrival',
  'fr22.dialog.arr.desc': 'Mark vehicle arrival at the destination sawmill to unlock QR log reconciliation.',
  'fr22.dialog.arr.selectTrip': 'Select Arriving Trip',
  'fr22.dialog.arr.selectTripPlaceholder': 'Choose an in-transit trip…',
  'fr22.dialog.arr.receiver': 'Sawmill Receiver / Yard Supervisor',
  'fr22.dialog.arr.receiverPlaceholder': 'e.g. Dilini Fernando (Yard Manager)',
  'fr22.dialog.arr.odometer': 'Odometer Reading (km, optional)',
  'fr22.dialog.arr.odometerPlaceholder': 'e.g. 142860',
  'fr22.dialog.arr.odometerError': 'Enter a valid non-negative odometer reading.',
  'fr22.dialog.arr.note': 'Arrival Notes (optional)',
  'fr22.dialog.arr.notePlaceholder': 'Gate seal checked, unloading at Bay 2',
  'fr22.dialog.arr.submit': 'Confirm Arrival',
  'fr22.dialog.arr.noInTransit': 'No in-transit trips are currently awaiting arrival confirmation.',

  'fr22.dialog.receipt.eyebrow': 'Reconciliation Record',
  'fr22.dialog.receipt.title': 'Trip Reconciliation Summary - {tripCode}',
  'fr22.dialog.receipt.submittedBy': 'Submitted By',
  'fr22.dialog.receipt.submittedAt': 'Submitted At',
  'fr22.dialog.receipt.loaded': 'Loaded Manifest',
  'fr22.dialog.receipt.received': 'Received at Sawmill',
  'fr22.dialog.receipt.variance': 'Variance',
  'fr22.dialog.receipt.missingLogs': 'Missing Log IDs',
  'fr22.dialog.receipt.note': 'Investigation / Remarks',
  'fr22.dialog.receipt.none': 'None',

  'fr22.feedback.cpLogged': 'Checkpoint "{checkpoint}" logged for {tripCode}.',
  'fr22.feedback.arrived': '{tripCode} confirmed arrived at {mill}. Reconciliation unlocked.',
  'fr22.feedback.flagged': '{tripCode} flagged for BR-11 investigation ({missing} missing logs).',
  'fr22.feedback.matched': '{tripCode} marked as Reconciled & Matched.',
  'fr22.readOnlyNotice':
    'Read-only access: your role can inspect trips and reconciliation reports but cannot modify records.',
};

const SI: Dictionary = {
  'fr22.breadcrumb.transport': 'ප්‍රවාහනය',
  'fr22.breadcrumb.title': 'පැමිණීම සහ සැසඳීම',
  'fr22.title': 'මුරපොළවල්, පැමිණීම සහ දැව කොට සැසඳීම',
  'fr22.description': 'ප්‍රවාහන මුරපොළවල් නිරීක්ෂණය කර, ලී මෝලට පැමිණීම තහවුරු කර, QR ස්කෑන් සමඟ සසඳන්න (BR-11).',
  'fr22.view.checkpoints': 'මුරපොළවල් සහ පැමිණීම',
  'fr22.view.reconciliation': 'පැටවූ සහ ලැබුණු සැසඳීම',
  'fr22.actions.confirmArrival': 'පැමිණීම තහවුරු කරන්න',
  'fr22.actions.logCheckpointPass': 'මුරපොළ සටහන් කරන්න',
  'fr22.actions.reconcile': 'සසඳන්න',
  'fr22.actions.scanQr': 'QR ස්කෑන්',
  'fr22.actions.markMatched': 'සැසඳුණු බව සලකුණු කරන්න',
  'fr22.actions.submitFlag': 'විමර්ශනය සඳහා යොමු කරන්න',
  'fr22.status.IN_TRANSIT': 'ප්‍රවාහනයේ',
  'fr22.status.ARRIVED_PENDING': 'පැමිණියා · පරීක්ෂාවට',
  'fr22.status.DISCREPANCY_FLAGGED': 'විමර්ශනය සඳහා සලකුණු කළා',
  'fr22.status.RECONCILED_MATCHED': 'සැසඳී ගැලපේ',
};

const TA: Dictionary = {
  'fr22.breadcrumb.transport': 'போக்குவரத்து',
  'fr22.breadcrumb.title': 'வருகை & ஒப்பீடு',
  'fr22.title': 'சோதனைச் சாவடிகள், வருகை & மரக்கட்டை ஒப்பீடு',
  'fr22.description':
    'போக்குவரத்து சோதனைச் சாவடிகளைக் கண்காணித்து, மர ஆலை வருகையை உறுதிப்படுத்தி QR ஸ்கேன்களுடன் ஒப்பிடுங்கள் (BR-11).',
  'fr22.view.checkpoints': 'சோதனைச் சாவடிகள் & வருகை',
  'fr22.view.reconciliation': 'ஏற்றப்பட்ட மற்றும் பெறப்பட்ட ஒப்பீடு',
  'fr22.actions.confirmArrival': 'வருகையை உறுதிசெய்',
  'fr22.actions.logCheckpointPass': 'சாவடி பதிவிடு',
  'fr22.actions.reconcile': 'ஒப்பிடு',
  'fr22.actions.scanQr': 'QR ஸ்கேன்',
  'fr22.actions.markMatched': 'ஒப்பிடப்பட்டு பொருந்தியது',
  'fr22.actions.submitFlag': 'விசாரணைக்கு சமர்ப்பி',
  'fr22.status.IN_TRANSIT': 'பயணத்தில்',
  'fr22.status.ARRIVED_PENDING': 'வந்தது · சரிபார்ப்பு நிலுவையில்',
  'fr22.status.DISCREPANCY_FLAGGED': 'விசாரணைக்கு குறிக்கப்பட்டது',
  'fr22.status.RECONCILED_MATCHED': 'ஒப்பிடப்பட்டு பொருந்தியது',
};

const LOCAL_MESSAGES: Record<Locale, Dictionary> = { en: EN, si: SI, ta: TA };

function formatParams(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/**
 * Self-contained FR-22 translator that respects the active WR-08 locale
 * while falling back to global shared keys (common.*, dashboard.*, validation.*).
 */
export function useFr22T() {
  const locale = useLocale();
  const globalT = useT();

  return useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      if (key.startsWith('fr22.')) {
        const local = LOCAL_MESSAGES[locale]?.[key] ?? EN[key] ?? key;
        return formatParams(local, params);
      }
      return globalT(key, params);
    },
    [locale, globalT],
  );
}
