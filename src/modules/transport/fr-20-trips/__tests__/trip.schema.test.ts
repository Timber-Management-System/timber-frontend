import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  computeTripKpis,
  evaluateDispatchChecks,
  filterTrips,
  isInDateRange,
  isLicenceValid,
  isPermitValid,
  nextDeliveryNoteNo,
  nextTripCode,
  paginateTrips,
  sumVolume,
  validateTripForm,
} from '../schemas/trip.schema.ts';
import type {
  DriverOption,
  PermitOption,
  Trip,
  TripFormInput,
  TripListFilters,
  TripLog,
  VehicleOption,
} from '../types/trip.types.ts';

const TODAY = '2026-12-04'; // a Friday: this week is Mon 30 Nov to Sun 6 Dec

const permit = (over: Partial<PermitOption> = {}): PermitOption => ({
  permitId: 'TP-OK', status: 'ACTIVE', expiryDate: '2026-12-10', label: 'TP-OK', ...over,
});
const driver = (over: Partial<DriverOption> = {}): DriverOption => ({
  id: 'd1', fullName: 'S. Silva', licenceExpiry: '2028-01-01', ...over,
});
const vehicle = (over: Partial<VehicleOption> = {}): VehicleOption => ({
  id: 'v1', regNo: 'WP LK-4512', capacityTons: 10, serviceUpToDate: true, ...over,
});
const logLine = (over: Partial<TripLog> = {}): TripLog => ({
  logId: 'LOG-1', treeId: 'TREE-1', fellingPermitRef: 'PER-010', fellingPermitValid: true,
  species: 'Teak', lengthM: 2, volumeM3: 0.284, ...over,
});
const trip = (over: Partial<Trip> = {}): Trip =>
  ({
    id: 't1', tripCode: 'TRP-001', vehicleNo: 'WP LK-4512', driverName: 'S. Silva', originSite: 'Site A',
    destinationMill: 'Sawmill 1', permitRef: 'TP-1', logs: [logLine()], volumeM3: 0.284,
    departedAt: '2026-12-03T07:00:00.000Z', status: 'IN_TRANSIT', ...over,
  }) as Trip;

const input = (over: Partial<TripFormInput> = {}): TripFormInput => ({
  vehicleId: 'v1', driverId: 'd1', departure: '2026-12-10T07:00', originSite: 'Site A / Lot 4',
  destinationMill: 'Sawmill 1', permitRef: 'TP-OK', logIds: ['LOG-1'], ...over,
});

describe('permit and licence validity (BR-04)', () => {
  test('active and not expired is valid', () => assert.equal(isPermitValid(permit(), TODAY), true));
  test('expired, not active, or missing is not valid', () => {
    assert.equal(isPermitValid(permit({ expiryDate: '2026-12-01' }), TODAY), false);
    assert.equal(isPermitValid(permit({ status: 'PENDING' }), TODAY), false);
    assert.equal(isPermitValid(undefined, TODAY), false);
  });
  test('driver licence', () => {
    assert.equal(isLicenceValid(driver(), TODAY), true);
    assert.equal(isLicenceValid(driver({ licenceExpiry: '2026-11-01' }), TODAY), false);
  });
});

describe('evaluateDispatchChecks', () => {
  const ok = { permit: permit(), driver: driver(), vehicle: vehicle(), logs: [logLine()], today: TODAY };
  test('all pass', () => assert.equal(evaluateDispatchChecks(ok).allPassed, true));
  test('a vehicle with service overdue fails', () => {
    const r = evaluateDispatchChecks({ ...ok, vehicle: vehicle({ serviceUpToDate: false }) });
    assert.equal(r.serviceUpToDate, false);
    assert.equal(r.allPassed, false);
  });
  test('a log with an invalid felling permit fails', () => {
    const r = evaluateDispatchChecks({ ...ok, logs: [logLine(), logLine({ logId: 'LOG-2', fellingPermitValid: false })] });
    assert.equal(r.logsPermitted, false);
    assert.equal(r.allPassed, false);
  });
  test('no logs loaded fails', () => assert.equal(evaluateDispatchChecks({ ...ok, logs: [] }).allPassed, false));
  test('no permit selected fails', () => assert.equal(evaluateDispatchChecks({ ...ok, permit: undefined }).permitValid, false));
});

describe('validateTripForm', () => {
  test('a complete form has no errors in both modes', () => {
    assert.deepEqual(validateTripForm(input(), 'SAVE'), {});
    assert.deepEqual(validateTripForm(input(), 'DISPATCH'), {});
  });
  test('Save does not need a permit or logs, Dispatch does', () => {
    const bare = input({ permitRef: '', logIds: [] });
    assert.deepEqual(validateTripForm(bare, 'SAVE'), {});
    const errors = validateTripForm(bare, 'DISPATCH');
    assert.equal(errors.permitRef, 'fr20.error.permitRequired');
    assert.equal(errors.logIds, 'fr20.error.logsRequired');
  });
  test('basic fields are required', () => {
    const errors = validateTripForm(input({ vehicleId: '', driverId: '', departure: '', originSite: '', destinationMill: '' }), 'SAVE');
    assert.equal(Object.keys(errors).length, 5);
  });
  test('origin and destination must differ', () => {
    assert.equal(validateTripForm(input({ destinationMill: 'Site A / Lot 4' }), 'SAVE').destinationMill, 'fr20.error.sameLocation');
  });
});

describe('numbering', () => {
  test('nextTripCode continues the sequence', () => {
    assert.equal(nextTripCode([]), 'TRP-001');
    assert.equal(nextTripCode([{ tripCode: 'TRP-016' }, { tripCode: 'TRP-012' }]), 'TRP-017');
  });
  test('nextDeliveryNoteNo ignores trips without a note', () => {
    assert.equal(nextDeliveryNoteNo([{}, { deliveryNoteNo: 'DN-0316' }, { deliveryNoteNo: 'DN-0312' }]), 'DN-0317');
  });
  test('sumVolume rounds to 3 decimals (wireframe: 0.616)', () => {
    const logs = [logLine({ volumeM3: 0.284 }), logLine({ volumeM3: 0.21 }), logLine({ volumeM3: 0.122 })];
    assert.equal(sumVolume(logs), 0.616);
  });
});

describe('date ranges', () => {
  test('this week is Monday to Sunday', () => {
    assert.equal(isInDateRange('2026-11-30T05:00:00Z', 'THIS_WEEK', TODAY), true);
    assert.equal(isInDateRange('2026-12-06T20:00:00Z', 'THIS_WEEK', TODAY), true);
    assert.equal(isInDateRange('2026-11-29T20:00:00Z', 'THIS_WEEK', TODAY), false);
    assert.equal(isInDateRange('2026-12-07T01:00:00Z', 'THIS_WEEK', TODAY), false);
  });
  test('this month and all', () => {
    assert.equal(isInDateRange('2026-12-01T00:00:00Z', 'THIS_MONTH', TODAY), true);
    assert.equal(isInDateRange('2026-11-30T00:00:00Z', 'THIS_MONTH', TODAY), false);
    assert.equal(isInDateRange('2020-01-01T00:00:00Z', 'ALL', TODAY), true);
  });
});

describe('list: filters, KPIs, pages', () => {
  const all: TripListFilters = { query: '', status: 'ALL', origin: 'ALL', dateRange: 'ALL' };
  const trips = [
    trip({ id: 'a', tripCode: 'TRP-014', status: 'DISCREPANCY' }),
    trip({ id: 'b', tripCode: 'TRP-015', driverName: 'N. Dias', originSite: 'Site B' }),
    trip({ id: 'c', tripCode: 'TRP-012', status: 'DELIVERED', departedAt: '2026-11-07T07:00:00Z' }),
  ];
  test('filters by search text, status and origin', () => {
    assert.deepEqual(filterTrips(trips, { ...all, query: 'dias' }, TODAY).map((t) => t.id), ['b']);
    assert.deepEqual(filterTrips(trips, { ...all, status: 'DELIVERED' }, TODAY).map((t) => t.id), ['c']);
    assert.deepEqual(filterTrips(trips, { ...all, origin: 'Site B' }, TODAY).map((t) => t.id), ['b']);
    assert.deepEqual(filterTrips(trips, { ...all, dateRange: 'THIS_WEEK' }, TODAY).map((t) => t.id), ['a', 'b']);
  });
  test('KPIs', () => {
    assert.deepEqual(computeTripKpis(trips, TODAY), {
      inTransit: 1, deliveredThisMonth: 0, discrepancies: 1, logsInTransit: 1,
    });
  });
  test('pagination', () => {
    const many = Array.from({ length: 25 }, (_, i) => trip({ id: String(i) }));
    const p3 = paginateTrips(many, 3, 10);
    assert.equal(p3.items.length, 5);
    assert.deepEqual([p3.from, p3.to, p3.total, p3.pageCount], [21, 25, 25, 3]);
    assert.equal(paginateTrips(many, 99, 10).page, 3);
    assert.deepEqual(paginateTrips([], 1, 10), { items: [], page: 1, pageCount: 1, from: 0, to: 0, total: 0 });
  });
});
