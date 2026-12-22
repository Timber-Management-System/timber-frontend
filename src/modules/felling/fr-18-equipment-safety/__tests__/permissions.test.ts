import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  allowedIncidentTransitions,
  canApproveRecord,
  canCreate,
  canEditIncident,
  canEditRecord,
  canReturnRecord,
  canSubmitRecord,
  canView,
  canVoidRecord,
  isOwnIncidentToClose,
  isOwnRecordToApprove,
  isReadOnly,
} from '../permissions/fr18-permissions.ts';

/** Default "trees-felling" access from src/shared/lib/auth/permissions.ts. */
const SUPERVISOR = { name: 'Asela', access: { C: true, R: true, U: true, A: true } }; // FORESTRY_SUPERVISOR: CRUA
const FIELD_TEAM = { name: 'Kasun', access: { C: true, R: true, U: true, A: false } }; // FIELD_TEAM: CRU
const READ_ONLY = { name: 'Anura', access: { C: false, R: true, U: false, A: false } }; // ADMIN, MANAGEMENT…
const NO_ACCESS = { C: false, R: false, U: false, A: false }; // TRANSPORT, SALES, ACCOUNTANT

/** A record entered by the field team. */
const by = (status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'VOID', extra: { lastEditedBy?: string } = {}) => ({
  status,
  recordedBy: 'Kasun',
  ...extra,
});

describe('FR-18 page access', () => {
  test('read-only users see the read-only banner, writers do not', () => {
    assert.equal(isReadOnly(READ_ONLY.access), true);
    assert.equal(isReadOnly(FIELD_TEAM.access), false);
    assert.equal(isReadOnly(SUPERVISOR.access), false);
  });

  test('users without read access cannot view, only writers can create', () => {
    assert.equal(canView(NO_ACCESS), false);
    assert.equal(canCreate(READ_ONLY.access), false);
    assert.equal(canCreate(FIELD_TEAM.access), true);
  });
});

describe('FR-18 approval workflow (equipment usage, labour records)', () => {
  test('a draft can be edited, submitted and voided, not approved', () => {
    assert.equal(canEditRecord(FIELD_TEAM.access, by('DRAFT')), true);
    assert.equal(canSubmitRecord(FIELD_TEAM.access, by('DRAFT')), true);
    assert.equal(canVoidRecord(FIELD_TEAM.access, by('DRAFT')), true);
    assert.equal(canApproveRecord(SUPERVISOR, by('DRAFT')), false);
  });

  test('only users with approve (A) can approve or return a submitted record', () => {
    assert.equal(canApproveRecord(SUPERVISOR, by('SUBMITTED')), true);
    assert.equal(canReturnRecord(SUPERVISOR, by('SUBMITTED')), true);
    assert.equal(canApproveRecord(FIELD_TEAM, by('SUBMITTED')), false);
    assert.equal(canReturnRecord(FIELD_TEAM, by('SUBMITTED')), false);
    assert.equal(canSubmitRecord(FIELD_TEAM.access, by('SUBMITTED')), false);
  });

  test('approved and void records are locked for everyone', () => {
    for (const record of [by('APPROVED'), by('VOID')]) {
      for (const user of [SUPERVISOR, FIELD_TEAM]) {
        assert.equal(canEditRecord(user.access, record), false);
        assert.equal(canVoidRecord(user.access, record), false);
        assert.equal(canApproveRecord(user, record), false);
      }
    }
  });

  test('read-only users get no workflow actions', () => {
    for (const record of [by('DRAFT'), by('SUBMITTED')]) {
      assert.equal(canEditRecord(READ_ONLY.access, record), false);
      assert.equal(canSubmitRecord(READ_ONLY.access, record), false);
      assert.equal(canApproveRecord(READ_ONLY, record), false);
      assert.equal(canVoidRecord(READ_ONLY.access, record), false);
    }
  });
});

describe('FR-18 BR-07 four-eyes', () => {
  test('an approver cannot approve or return a record they entered', () => {
    const own = { status: 'SUBMITTED' as const, recordedBy: 'Asela' };
    assert.equal(canApproveRecord(SUPERVISOR, own), false);
    assert.equal(canReturnRecord(SUPERVISOR, own), false);
    assert.equal(isOwnRecordToApprove(SUPERVISOR, own), true);
  });

  test('the last person to change a record cannot approve it either', () => {
    const changed = by('SUBMITTED', { lastEditedBy: 'Asela' });
    assert.equal(canApproveRecord(SUPERVISOR, changed), false);
    assert.equal(isOwnRecordToApprove(SUPERVISOR, changed), true);
  });

  test('someone else can approve, and no note is shown to them', () => {
    assert.equal(canApproveRecord(SUPERVISOR, by('SUBMITTED')), true);
    assert.equal(isOwnRecordToApprove(SUPERVISOR, by('SUBMITTED')), false);
  });

  test('the reporter cannot close their own incident', () => {
    const own = { status: 'RESOLVED' as const, reportedBy: 'Asela' };
    assert.deepEqual(allowedIncidentTransitions(SUPERVISOR, own), []);
    assert.equal(isOwnIncidentToClose(SUPERVISOR, own), true);
  });
});

describe('FR-18 safety incidents', () => {
  const reported = (status: 'REPORTED' | 'UNDER_INVESTIGATION' | 'ACTION_REQUIRED' | 'RESOLVED' | 'CLOSED') => ({
    status,
    reportedBy: 'Kasun',
  });

  test('the investigation moves on with update (U)', () => {
    assert.deepEqual(allowedIncidentTransitions(FIELD_TEAM, reported('REPORTED')), ['UNDER_INVESTIGATION']);
    assert.deepEqual(allowedIncidentTransitions(FIELD_TEAM, reported('UNDER_INVESTIGATION')), ['ACTION_REQUIRED']);
  });

  test('marking it resolved needs approve (A), as the backend checks', () => {
    assert.deepEqual(allowedIncidentTransitions(FIELD_TEAM, reported('ACTION_REQUIRED')), []);
    assert.deepEqual(allowedIncidentTransitions(SUPERVISOR, reported('UNDER_INVESTIGATION')), [
      'ACTION_REQUIRED',
      'RESOLVED',
    ]);
    assert.deepEqual(allowedIncidentTransitions(SUPERVISOR, reported('ACTION_REQUIRED')), ['RESOLVED']);
  });

  test('closing a resolved incident is the sign-off and needs approve (A)', () => {
    assert.deepEqual(allowedIncidentTransitions(FIELD_TEAM, reported('RESOLVED')), []);
    assert.deepEqual(allowedIncidentTransitions(SUPERVISOR, reported('RESOLVED')), ['CLOSED']);
    assert.deepEqual(allowedIncidentTransitions(SUPERVISOR, reported('CLOSED')), []);
  });

  test('details can only be corrected until the investigation reaches a conclusion', () => {
    assert.equal(canEditIncident(FIELD_TEAM.access, reported('REPORTED')), true);
    assert.equal(canEditIncident(FIELD_TEAM.access, reported('UNDER_INVESTIGATION')), true);
    assert.equal(canEditIncident(FIELD_TEAM.access, reported('ACTION_REQUIRED')), false);
    assert.equal(canEditIncident(READ_ONLY.access, reported('REPORTED')), false);
  });

  test('read-only users cannot change an incident status', () => {
    assert.deepEqual(allowedIncidentTransitions(READ_ONLY, reported('REPORTED')), []);
  });
});
