/**
 * FR-12 · The checks a tree must pass before it is approved for felling. Pure functions, so the
 * review dialog, the approve button and the mock API all use the same answer. The backend repeats them.
 *
 *   BR-02  not a protected species (FR-13 list)          BR-06  permit active and not expired
 *   BR-01  permit quota covers this tree after the trees already approved on it
 *          species is one the permit allows; survey complete; photo and GPS present
 *   BR-07  four-eyes: the person approving did not survey the tree
 */
import { checkPermitQuota, remainingQuota, roundM3 } from '../../../../business-rules/br-01-permit-quota/index.ts';
import { isProtectedSpecies } from '../../../../business-rules/br-02-protected-species/index.ts';
import { checkDocumentNotExpired } from '../../../../business-rules/br-06-expired-licence-block/index.ts';
import type { ApprovalCheck, PermitSnapshot } from '../types/tree.ts';

/** "Ebony (Kaluwara)" → "Ebony": the survey adds the local name in brackets. */
export const baseSpecies = (species: string) => species.replace(/\s*\(.*\)\s*$/, '').trim();

export function speciesMatches(species: string, list: readonly string[]): boolean {
  return isProtectedSpecies(baseSpecies(species), list) || isProtectedSpecies(species, list);
}

export interface CheckInput {
  species: string;
  volumeM3: number;
  girthCm: number;
  heightM: number;
  photo: string;
  latitude: number;
  longitude: number;
  surveyedBy: string;
  isProtected: boolean;
  permitId: string;
  permit: PermitSnapshot | null;
  committedM3: number;
  /** "YYYY-MM-DD" in the company time zone. */
  today: string;
  /** Who would approve; leave out to skip the four-eyes check. */
  approver?: string;
}

const validGps = (lat: number, lng: number) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  Math.abs(lat) <= 90 &&
  Math.abs(lng) <= 180 &&
  !(lat === 0 && lng === 0);

/** Quota free for new approvals on a permit. */
export function freeQuota(permit: PermitSnapshot | null, committedM3: number): number {
  if (!permit) return 0;
  return roundM3(remainingQuota(permit.allocatedM3, permit.usedM3) - committedM3);
}

export function approvalChecks(input: CheckInput): ApprovalCheck[] {
  const { permit } = input;
  const permitOk =
    permit !== null &&
    permit.status === 'ACTIVE' &&
    checkDocumentNotExpired({ documentRef: permit.reference, expiresOn: permit.validUntil, onDate: input.today }).ok;
  const quota = permit
    ? checkPermitQuota({
        allocatedM3: permit.allocatedM3,
        usedM3: roundM3(permit.usedM3 + input.committedM3),
        requestedM3: input.volumeM3,
      })
    : null;

  const checks: ApprovalCheck[] = [
    { key: 'notProtected', rule: 'BR-02', passed: !input.isProtected, values: { species: input.species } },
    {
      key: 'validPermit',
      rule: 'BR-06',
      passed: permitOk,
      values: { permit: input.permitId || '—', date: permit?.validUntil ?? '—' },
    },
    {
      key: 'speciesOnPermit',
      passed: permit !== null && speciesMatches(input.species, permit.species),
      values: { species: baseSpecies(input.species), allowed: permit?.species.join(', ') || '—' },
    },
    {
      key: 'quotaEnough',
      rule: 'BR-01',
      passed: quota?.ok === true,
      values: { left: Math.max(0, freeQuota(permit, input.committedM3)), needs: roundM3(input.volumeM3) },
    },
    { key: 'surveyComplete', passed: input.girthCm > 0 && input.heightM > 0 && input.volumeM3 > 0 },
    { key: 'photoGps', passed: input.photo.trim() !== '' && validGps(input.latitude, input.longitude) },
  ];
  if (input.approver !== undefined) {
    checks.push({
      key: 'independentReviewer',
      rule: 'BR-07',
      passed: input.approver.trim() !== '' && input.approver !== input.surveyedBy,
      values: { name: input.surveyedBy },
    });
  }
  return checks;
}

export const allPassed = (checks: ApprovalCheck[]) => checks.every((c) => c.passed);

/** Rejecting or re-opening needs a reason a reader can act on. */
export const REASON_MIN = 10;
export const reasonOk = (reason: string) => reason.trim().length >= REASON_MIN;
