import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  companyDateTime,
  equipmentUsageBody,
  INCIDENT_STATUS_ACTION,
  labourRecordBody,
  occurredAt,
  safetyIncidentBody,
  toEquipmentUsage,
  toLabourRecord,
  toSafetyIncident,
  toWorkOrderOption,
} from '../api/backend-mappers.ts';

const names = {
  workOrderNo: 'WO-2026-0041',
  siteCode: 'HIN',
  siteName: 'Hiniduma / L-07',
  recordedBy: 'Nimal Perera',
  editedBy: 'Kasun Silva',
  approvedBy: 'Asela Fernando',
};

describe('FR-18 backend mapping: equipment usage', () => {
  const backend = {
    id: 12,
    workOrderId: 41,
    equipment: 'CS-014',
    hours: 8.5,
    fuelLitres: 9.5,
    usedOn: '2026-11-18',
    version: 3,
    createdAt: '2026-11-18T12:00:00Z',
    updatedAt: '2026-11-19T02:40:00Z',
    equipmentType: 'CHAINSAW' as const,
    equipmentCode: 'CS-014',
    operatorName: 'Sunil Bandara',
    startTime: '07:00:00',
    endTime: '15:30:00',
    condition: 'GOOD' as const,
    status: 'APPROVED' as const,
    approvedAt: '2026-11-19T02:40:00Z',
    names,
  };

  test('maps the row and its names for the table', () => {
    const r = toEquipmentUsage(backend);
    assert.equal(r.id, '12');
    assert.equal(r.reference, 'EQU-0012');
    assert.equal(r.workOrderRef, 'WO-2026-0041');
    assert.equal(r.siteRef, 'HIN');
    assert.equal(r.siteName, 'Hiniduma / L-07');
    assert.equal(r.startTime, '07:00');
    assert.equal(r.endTime, '15:30');
    assert.equal(r.hoursUsed, 8.5);
    assert.equal(r.recordedBy, 'Nimal Perera');
    assert.equal(r.lastEditedBy, 'Kasun Silva');
    assert.equal(r.approvedBy, 'Asela Fernando');
    assert.equal(r.notes, '');
  });

  test('builds the save body with the work order id, submit flag and version', () => {
    const body = equipmentUsageBody(
      {
        usageDate: '2026-11-18',
        workOrderRef: 'WO-2026-0041',
        equipmentType: 'CHAINSAW',
        equipmentCode: ' CS-014 ',
        operatorName: '',
        startTime: '07:00',
        endTime: '15:30',
        fuelLitres: null,
        condition: 'GOOD',
        notes: '',
      },
      41,
      true,
      3,
    );
    assert.equal(body.workOrderId, 41);
    assert.equal(body.usedOn, '2026-11-18');
    assert.equal(body.equipmentCode, 'CS-014');
    assert.equal(body.operatorName, null);
    assert.equal(body.notes, null);
    assert.equal(body.submit, true);
    assert.equal(body.version, 3);
  });
});

describe('FR-18 backend mapping: labour records', () => {
  test('the employee number is the worker code', () => {
    const r = toLabourRecord({
      id: 4,
      workOrderId: 41,
      workerId: 7,
      workDate: '2026-11-21',
      hours: 7.5,
      overtimeHours: 0,
      version: 0,
      createdAt: '2026-11-21T12:00:00Z',
      workerCode: 'EMP-0131',
      workerName: 'Ruwan Kumara',
      role: 'FELLER',
      attendance: 'PRESENT',
      startTime: '06:30:00',
      endTime: '14:00:00',
      status: 'SUBMITTED',
      names,
    });
    assert.equal(r.reference, 'LAB-0004');
    assert.equal(r.workerId, 'EMP-0131');
    assert.equal(r.workerRole, 'FELLER');
    assert.equal(r.hoursWorked, 7.5);
    assert.equal(r.startTime, '06:30');
  });

  test('a casual worker goes by name; absent sends no times or overtime', () => {
    const body = labourRecordBody(
      {
        workDate: '2026-11-22',
        workOrderRef: 'WO-2026-0041',
        workerName: 'Lahiru Wijesinghe',
        workerId: '',
        workerRole: 'HELPER',
        attendance: 'ABSENT',
        startTime: '06:30',
        endTime: '10:30',
        overtimeHours: 2,
        task: '',
        notes: '',
      },
      41,
    );
    assert.equal(body.workerCode, null);
    assert.equal(body.workerName, 'Lahiru Wijesinghe');
    assert.equal(body.startTime, null);
    assert.equal(body.endTime, null);
    assert.equal(body.overtimeHours, 0);
    assert.equal(body.version, undefined);
  });
});

describe('FR-18 backend mapping: safety incidents', () => {
  test('site date and time are company time (UTC+05:30) both ways', () => {
    assert.equal(occurredAt('2026-11-20', '13:05'), '2026-11-20T07:35:00.000Z');
    assert.deepEqual(companyDateTime('2026-11-20T07:35:00Z'), { date: '2026-11-20', time: '13:05' });
    assert.deepEqual(companyDateTime('2026-11-20T20:00:00Z'), { date: '2026-11-21', time: '01:30' });
  });

  test('maps the incident and keeps only status steps in its history', () => {
    const i = toSafetyIncident({
      id: 2,
      incidentNo: 'INC-2026-0002',
      workOrderId: 41,
      occurredAt: '2026-11-20T07:35:00Z',
      type: 'INJURY',
      severity: 'HIGH',
      description: 'Cut on the forearm',
      injuredCount: 1,
      status: 'ACTION_REQUIRED',
      version: 2,
      createdAt: '2026-11-20T08:00:00Z',
      correctiveAction: 'Issue sleeves',
      names,
      history: [
        { action: 'REPORTED', by: 'Nimal Perera', at: '2026-11-20T08:00:00Z' },
        { action: 'INVESTIGATE', by: 'Asela Fernando', at: '2026-11-20T11:30:00Z', note: 'Statements taken' },
        { action: 'NOTE', by: 'Asela Fernando', at: '2026-11-20T12:00:00Z', note: 'Called the hospital' },
        { action: 'REQUIRE_ACTION', by: 'Asela Fernando', at: '2026-11-21T02:30:00Z', note: 'Issue sleeves' },
      ],
    });
    assert.equal(i.reference, 'INC-2026-0002');
    assert.equal(i.incidentDate, '2026-11-20');
    assert.equal(i.incidentTime, '13:05');
    assert.equal(i.incidentType, 'INJURY');
    assert.equal(i.reportedBy, 'Nimal Perera');
    assert.equal(i.location, '');
    assert.deepEqual(
      i.history.map((h) => h.status),
      ['REPORTED', 'UNDER_INVESTIGATION', 'ACTION_REQUIRED'],
    );
    assert.equal(i.history[0].note, '');
  });

  test('builds the save body and names the step for each status', () => {
    const body = safetyIncidentBody(
      {
        incidentDate: '2026-11-20',
        incidentTime: '13:05',
        workOrderRef: 'WO-2026-0041',
        location: ' Landing 1 ',
        incidentType: 'INJURY',
        severity: 'HIGH',
        peopleInvolved: '',
        injuredCount: 1,
        equipmentInvolved: '',
        description: ' Cut on the forearm ',
        immediateAction: 'First aid',
      },
      41,
      5,
    );
    assert.equal(body.occurredAt, '2026-11-20T07:35:00.000Z');
    assert.equal(body.type, 'INJURY');
    assert.equal(body.location, 'Landing 1');
    assert.equal(body.description, 'Cut on the forearm');
    assert.equal(body.peopleInvolved, null);
    assert.equal(body.version, 5);
    assert.equal(INCIDENT_STATUS_ACTION.UNDER_INVESTIGATION, 'investigate');
    assert.equal(INCIDENT_STATUS_ACTION.ACTION_REQUIRED, 'require-action');
    assert.equal(INCIDENT_STATUS_ACTION.CLOSED, 'close');
  });
});

describe('FR-18 backend mapping: work orders', () => {
  test('an FR-15 work order becomes a form option with its id', () => {
    assert.deepEqual(
      toWorkOrderOption({
        id: '41',
        workOrderId: 'WO-2026-0041',
        siteLotId: '7',
        siteLot: 'Hiniduma / L-07',
        status: 'PLANNED',
      }),
      { id: '41', reference: 'WO-2026-0041', siteRef: '7', siteName: 'Hiniduma / L-07' },
    );
  });
});
