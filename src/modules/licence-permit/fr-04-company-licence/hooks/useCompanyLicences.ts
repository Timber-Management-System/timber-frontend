'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { useSession } from '@/shared/lib/auth/SessionProvider';

import {
  correctCompanyLicence,
  createCompanyLicence,
  getCompanyLicences,
  licenceErrorKey,
  renewCompanyLicence,
  uploadLicenceDocument,
} from '../api/companyLicenceApi';
import type { CompanyLicence, CompanyLicenceFormData, LicenceStatus, LicenceSummary } from '../types/companyLicence';

export type StatusFilter = '' | LicenceStatus;

/** Result of a save: `ok`, or the i18n key of the problem. */
export type SaveResult = { ok: true; licence: CompanyLicence } | { ok: false; errorKey: string };

const URGENCY: Record<LicenceStatus, number> = { expired: 0, 'expiring-soon': 1, active: 2 };

export function useCompanyLicences() {
  const { user } = useSession();
  const userName = user?.fullName ?? '';
  const [licences, setLicences] = useState<CompanyLicence[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [type, setType] = useState('');
  const [authority, setAuthority] = useState('');

  const reload = useCallback(async () => {
    setLoadFailed(false);
    try {
      setLicences(await getCompanyLicences());
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getCompanyLicences()
      .then((rows) => active && setLicences(rows))
      .catch(() => active && setLoadFailed(true));
    return () => {
      active = false;
    };
  }, []);

  const all = useMemo(() => licences ?? [], [licences]);

  // Most urgent first: expired, then expiring soonest, then the rest by expiry date.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all
      .filter((l) => !status || l.status === status)
      .filter((l) => !type || l.licenceType === type)
      .filter((l) => !authority || l.issuingAuthority === authority)
      .filter(
        (l) =>
          !q || [l.licenceNumber, l.issuingAuthority, l.remarks ?? ''].some((text) => text.toLowerCase().includes(q)),
      )
      .sort((a, b) => URGENCY[a.status] - URGENCY[b.status] || a.expiryDate.localeCompare(b.expiryDate));
  }, [all, search, status, type, authority]);

  const summary = useMemo<LicenceSummary>(
    () => ({
      total: all.length,
      active: all.filter((l) => l.status === 'active').length,
      expiringSoon: all.filter((l) => l.status === 'expiring-soon').length,
      expired: all.filter((l) => l.status === 'expired').length,
    }),
    [all],
  );

  const authorities = useMemo(() => [...new Set(all.map((l) => l.issuingAuthority))].sort(), [all]);

  const replace = (licence: CompanyLicence) =>
    setLicences((rows) => {
      const list = rows ?? [];
      return list.some((l) => l.id === licence.id)
        ? list.map((l) => (l.id === licence.id ? licence : l))
        : [licence, ...list];
    });

  const run = async (action: () => Promise<CompanyLicence>): Promise<SaveResult> => {
    try {
      const licence = await action();
      replace(licence);
      return { ok: true, licence };
    } catch (error) {
      return { ok: false, errorKey: licenceErrorKey(error) };
    }
  };

  return {
    licences: all,
    loading: licences === null && !loadFailed,
    loadFailed,
    reload,
    filtered,
    summary,
    authorities,
    filters: { search, setSearch, status, setStatus, type, setType, authority, setAuthority },
    activeFilters: [status, type, authority].filter(Boolean).length,
    clearFilters: () => {
      setSearch('');
      setStatus('');
      setType('');
      setAuthority('');
    },
    add: (data: CompanyLicenceFormData) => run(() => createCompanyLicence(data, userName)),
    correct: (id: string, data: CompanyLicenceFormData, reason: string) =>
      run(() => correctCompanyLicence(id, data, reason, userName)),
    renew: (id: string, dates: { issueDate: string; expiryDate: string }, reason: string) =>
      run(() => renewCompanyLicence(id, dates, reason, userName)),
    upload: (id: string, file: File) => run(() => uploadLicenceDocument(id, file, userName)),
  };
}
