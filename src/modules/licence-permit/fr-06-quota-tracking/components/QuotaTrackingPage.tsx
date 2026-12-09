'use client';

import { useMemo, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { remainingQuota, utilizationPercent } from '@/business-rules/br-01-permit-quota';
import { useQuotaTracking } from '../hooks/useQuotaTracking';
import type { FellingEntry } from '../types/quota.types';
import { formatM3, quotaTone } from '../utils/format';

import { RecordFellingDialog } from './RecordFellingDialog';
import styles from './QuotaTracking.module.css';

const PAGE_SIZE = 5;
type SortKey = 'fellingDate' | 'volumeM3';
type StatusFilter = 'ALL' | 'APPROVED' | 'BLOCKED';

export function QuotaTrackingPage() {
  const locale = useLocale();
  const canCreate = usePermission('trees-felling', 'C');

  const [chosen, setChosen] = useState<string | null>(null);
  const { permits, entries, selectedPermitId, loading, error, refresh } = useQuotaTracking(chosen);
  const permit = permits.find((p) => p.id === selectedPermitId);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogKey, setDialogKey] = useState(0);
  const [saved, setSaved] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'fellingDate', dir: 'desc' });
  const [page, setPage] = useState(1);

  // Entries state can briefly belong to the previously selected permit: never show those rows.
  const permitEntries = useMemo(
    () => entries.filter((e) => e.permitId === selectedPermitId),
    [entries, selectedPermitId],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = permitEntries.filter(
      (e) =>
        (status === 'ALL' || e.status === status) &&
        (!q || [e.reference, e.species, e.siteName].some((v) => v.toLowerCase().includes(q))),
    );
    const sign = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) =>
      sort.key === 'volumeM3'
        ? (a.volumeM3 - b.volumeM3) * sign
        : (a.fellingDate.localeCompare(b.fellingDate) || a.recordedAt.localeCompare(b.recordedAt)) * sign,
    );
  }, [permitEntries, search, status, sort]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const allocated = permit?.allocatedM3 ?? 0;
  const used = permit?.usedM3 ?? 0;
  const remaining = remainingQuota(allocated, used);
  const percent = utilizationPercent(allocated, used);
  const tone = quotaTone(percent);
  const today = companyToday();
  const expired = !!permit && (permit.status !== 'ACTIVE' || today > permit.validUntil);
  const exhausted = !!permit && remaining <= 0;
  const approvedCount = permitEntries.filter((e) => e.status === 'APPROVED').length;
  const canRecord = canCreate && !!permit && !expired && !exhausted;

  const openDialog = () => {
    setSaved('');
    setDialogKey((k) => k + 1);
    setDialogOpen(true);
  };

  const toggleSort = (key: SortKey) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }));
    setPage(1);
  };
  const ariaSort = (key: SortKey) => (sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');

  const recordDisabledReason = !canCreate
    ? 'You do not have permission to record felling.'
    : expired
      ? 'This permit is expired.'
      : exhausted
        ? 'Quota is exhausted on this permit.'
        : '';

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: 'Licences & permits' }, { label: 'Quota tracking' }]}
        title="Felling quota tracking"
        description="Quota used and remaining per felling permit. Entries above the remaining quota are blocked."
        actions={
          <div className={styles.headerActions}>
            <SelectField
              className={styles.permitPicker}
              label="Permit"
              options={permits.map((p) => ({ value: p.id, label: `${p.reference} · ${p.siteName}` }))}
              value={selectedPermitId}
              onChange={(e) => {
                setChosen(e.target.value);
                setPage(1);
                setSaved('');
              }}
              disabled={permits.length === 0}
            />
            <Button
              leftIcon={<Icon name="plus" />}
              onClick={openDialog}
              disabled={!canRecord}
              title={recordDisabledReason || undefined}
            >
              Record felling entry
            </Button>
          </div>
        }
      />

      <div className={styles.stack}>
        {error != null && (
          <Callout tone="crit" title="Could not load the latest quota data">
            What you see may be out of date.{' '}
            <Button variant="ghost" size="sm" onClick={refresh}>
              Try again
            </Button>
          </Callout>
        )}
        {saved && <Callout tone="ok">{saved}</Callout>}

        {loading ? (
          <Card>
            <div className={styles.empty} role="status">
              Loading quota…
            </div>
          </Card>
        ) : !permit ? (
          <Card>
            <div className={styles.empty}>
              <Icon name="file" size={28} />
              <h3>No felling permits found</h3>
              <p>Quota is tracked per felling permit. Add a permit under Licences &amp; permits first.</p>
            </div>
          </Card>
        ) : (
          <>
            {expired && (
              <Callout tone="crit" title="Permit not active">
                {permit.reference}{' '}
                {today > permit.validUntil ? `expired on ${formatDate(permit.validUntil, locale)}` : 'is not active'}.
                New felling entries are blocked.
              </Callout>
            )}
            {!expired && exhausted && (
              <Callout tone="crit" title="Quota exhausted">
                No quota is left on {permit.reference}. Recording is disabled until the quota is amended.
              </Callout>
            )}
            {!expired && !exhausted && percent >= 90 && (
              <Callout tone="warn" title="Quota almost used">
                Only {formatM3(remaining, locale)} m³ ({formatM3(100 - percent, locale)}%) is left on {permit.reference}
                .
              </Callout>
            )}

            <section className={styles.kpiGrid} aria-label="Quota summary">
              <div className={styles.kpi}>
                <h2 className={styles.kpiLabel}>Total allocated quota</h2>
                <div className={styles.kpiValue}>
                  {formatM3(allocated, locale)}
                  <small>m³</small>
                </div>
                <p className={styles.kpiNote}>Permit {permit.reference}</p>
              </div>
              <div className={styles.kpi}>
                <h2 className={styles.kpiLabel}>Quota used</h2>
                <div className={styles.kpiValue}>
                  {formatM3(used, locale)}
                  <small>m³</small>
                </div>
                <p className={styles.kpiNote}>
                  {formatM3(percent, locale)}% utilised · {approvedCount} approved{' '}
                  {approvedCount === 1 ? 'entry' : 'entries'}
                </p>
              </div>
              <div
                className={`${styles.kpi} ${tone === 'ok' ? styles.kpiOk : tone === 'warn' ? styles.kpiWarn : styles.kpiCrit}`}
              >
                <h2 className={styles.kpiLabel}>Remaining quota</h2>
                <div className={styles.kpiValue}>
                  {formatM3(remaining, locale)}
                  <small>m³</small>
                </div>
                <div
                  className={styles.bar}
                  role="progressbar"
                  aria-label="Quota utilisation"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, Math.round(percent))}
                >
                  <div
                    className={`${styles.barFill} ${tone === 'ok' ? styles.fillOk : tone === 'warn' ? styles.fillWarn : styles.fillCrit}`}
                    style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                  />
                </div>
                <div className={styles.barScale}>
                  <span>0%</span>
                  <span>{formatM3(percent, locale)}% used</span>
                  <span>100%</span>
                </div>
              </div>
              <div className={styles.kpi}>
                <h2 className={styles.kpiLabel}>Permit</h2>
                <div className={styles.kpiValue}>
                  <span className={styles.mono}>{permit.reference}</span>
                </div>
                <p className={styles.kpiNote}>{permit.siteName}</p>
                <p className={styles.kpiNote}>
                  <Badge tone={expired ? 'crit' : 'ok'}>{expired ? 'Not active' : 'Active'}</Badge> Valid until{' '}
                  {formatDate(permit.validUntil, locale)}
                </p>
              </div>
            </section>

            <Card
              flush
              title="Recorded felling entries"
              subtitle="Approved and blocked entries for this permit. Entries cannot be edited or deleted."
            >
              <div className={styles.toolbar}>
                <TextField
                  label="Search"
                  icon="search"
                  placeholder="Entry no., species or site"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
                <SelectField
                  label="Status"
                  options={[
                    { value: 'ALL', label: 'All statuses' },
                    { value: 'APPROVED', label: 'Approved' },
                    { value: 'BLOCKED', label: 'Blocked' },
                  ]}
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value as StatusFilter);
                    setPage(1);
                  }}
                />
                <span className={styles.toolbarCount} aria-live="polite">
                  {rows.length} {rows.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              {permitEntries.length === 0 ? (
                <div className={styles.empty}>
                  <Icon name="axe" size={28} />
                  <h3>No felling records logged yet — {formatM3(remaining, locale)} m³ available</h3>
                  <p>Record the first felling entry to start tracking quota use on this permit.</p>
                  {canRecord && (
                    <Button leftIcon={<Icon name="plus" />} onClick={openDialog}>
                      Record first felling entry
                    </Button>
                  )}
                </div>
              ) : rows.length === 0 ? (
                <div className={styles.empty}>
                  <h3>No entries match your search</h3>
                  <p>Clear the search or change the status filter.</p>
                </div>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">Entry</th>
                        <th scope="col" aria-sort={ariaSort('fellingDate')}>
                          <button type="button" className={styles.sortBtn} onClick={() => toggleSort('fellingDate')}>
                            Felling date {sort.key === 'fellingDate' ? (sort.dir === 'asc' ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th scope="col">Site</th>
                        <th scope="col">Species</th>
                        <th scope="col" className={styles.num} aria-sort={ariaSort('volumeM3')}>
                          <button type="button" className={styles.sortBtn} onClick={() => toggleSort('volumeM3')}>
                            Volume (m³) {sort.key === 'volumeM3' ? (sort.dir === 'asc' ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th scope="col" className={styles.num}>
                          Remaining after
                        </th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((e) => (
                        <EntryRow key={e.id} entry={e} locale={locale} />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {rows.length > 0 && (
                <div className={styles.pager}>
                  <span>
                    Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, rows.length)} of{' '}
                    {rows.length}
                  </span>
                  <div className={styles.pagerBtns}>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={currentPage <= 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={currentPage >= pageCount}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </>
        )}
      </div>

      {permit && (
        <div className={styles.stickyBar}>
          <div>
            <span className={styles.stickyLabel}>Remaining quota</span>
            <span className={styles.stickyValue}>{formatM3(remaining, locale)} m³</span>
          </div>
          <Button onClick={openDialog} disabled={!canRecord}>
            Record felling
          </Button>
        </div>
      )}

      <RecordFellingDialog
        key={dialogKey}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        permits={permits}
        defaultPermitId={selectedPermitId}
        onRecorded={(result) => {
          setChosen(result.permit.id);
          setSaved(
            `Felling entry ${result.entry.reference} recorded. ${formatM3(result.entry.remainingAfterM3, locale)} m³ of quota remains.`,
          );
          refresh();
        }}
        onStale={refresh}
      />
    </div>
  );
}

function EntryRow({ entry, locale }: { entry: FellingEntry; locale: string }) {
  const blocked = entry.status === 'BLOCKED';
  return (
    <tr className={blocked ? styles.rowBlocked : undefined}>
      <td data-label="Entry">
        <span className={styles.mono}>{entry.reference}</span>
      </td>
      <td data-label="Felling date">{formatDate(entry.fellingDate, locale)}</td>
      <td data-label="Site">{entry.siteName}</td>
      <td data-label="Species">
        {entry.species}
        <span className={styles.sub}>{entry.logCount} logs</span>
      </td>
      <td data-label="Volume (m³)" className={styles.num}>
        {formatM3(entry.volumeM3, locale)}
      </td>
      <td data-label="Remaining after" className={styles.num}>
        {formatM3(entry.remainingAfterM3, locale)}
      </td>
      <td data-label="Status">
        <Badge tone={blocked ? 'crit' : 'ok'}>{blocked ? 'Blocked' : 'Approved'}</Badge>
        {blocked && entry.blockedReason && <span className={styles.reason}>{entry.blockedReason}</span>}
      </td>
    </tr>
  );
}
