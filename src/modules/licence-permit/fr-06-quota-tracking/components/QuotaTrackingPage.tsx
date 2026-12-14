'use client';

import { useMemo, useState } from 'react';

import { remainingQuota, utilizationPercent } from '@/business-rules/br-01-permit-quota';
import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { Meter } from '@/shared/components/ui/Meter';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { TabPanel, Tabs } from '@/shared/components/ui/Tabs';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { companyToday, diffDays } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useQuotaTracking } from '../hooks/useQuotaTracking';
import type { FellingEntry } from '../types/quota.types';
import { formatM3, quotaTone } from '../utils/format';

import { BlockedAttemptsView, blockedReasonText } from './BlockedAttemptsView';
import styles from './QuotaTracking.module.css';
import { RecordFellingDialog } from './RecordFellingDialog';

type StatusFilter = '' | 'APPROVED' | 'BLOCKED';

/**
 * FR-06 Felling quota tracking (BR-01): how much of each felling permit is used and left.
 * Cards read left to right the way people ask: which permit → how much it allows → used → left.
 * The chosen permit is in the address (?permit=FP-2026-001) so links and Back work.
 */
export function QuotaTrackingPage() {
  const t = useT();
  const locale = useLocale();
  const isPhone = useMediaQuery('(max-width: 640px)');
  const canCreate = usePermission('trees-felling', 'C');
  const [chosen, setChosen] = useUrlParam('permit');
  const [viewParam, setView] = useUrlParam('view');
  const view = viewParam === 'blocked' ? 'blocked' : 'permit';
  const { permits, entries, selectedPermitId, loading, error, refresh } = useQuotaTracking(chosen);
  const permit = permits.find((p) => p.id === selectedPermitId);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogKey, setDialogKey] = useState(0);
  const [saved, setSaved] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');

  // Entries can briefly belong to the previously selected permit: never show those rows.
  const permitEntries = useMemo(
    () => entries.filter((e) => e.permitId === selectedPermitId),
    [entries, selectedPermitId],
  );
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return permitEntries
      .filter(
        (e) =>
          (!status || e.status === status) &&
          (!q || [e.reference, e.species, e.siteName].some((v) => v.toLowerCase().includes(q))),
      )
      .sort((a, b) => b.fellingDate.localeCompare(a.fellingDate) || b.recordedAt.localeCompare(a.recordedAt));
  }, [permitEntries, search, status]);

  const allocated = permit?.allocatedM3 ?? 0;
  const used = permit?.usedM3 ?? 0;
  const remaining = remainingQuota(allocated, used);
  const percent = utilizationPercent(allocated, used);
  const tone = quotaTone(percent);
  const today = companyToday();
  const expired = !!permit && (permit.status !== 'ACTIVE' || today > permit.validUntil);
  const exhausted = !!permit && remaining <= 0;
  const daysLeft = permit ? diffDays(today, permit.validUntil) : 0;
  const approvedCount = permitEntries.filter((e) => e.status === 'APPROVED').length;
  const blockedCount = permitEntries.filter((e) => e.status === 'BLOCKED').length;
  const canRecord = canCreate && !!permit && !expired && !exhausted;
  const m3 = (n: number) => `${formatM3(n, locale)} m³`;

  const openDialog = () => {
    setSaved('');
    setDialogKey((k) => k + 1);
    setDialogOpen(true);
  };

  const blockedReason = !canCreate
    ? 'quota.noPermission'
    : expired
      ? 'quota.expiredShort'
      : exhausted
        ? 'quota.exhaustedShort'
        : '';

  function exportCsv() {
    if (!permit) return;
    downloadCsv(
      `quota-${permit.reference}`,
      [
        t('quota.col.entry'),
        t('quota.col.date'),
        t('quota.col.site'),
        t('quota.col.species'),
        t('quota.col.logs'),
        t('quota.col.volume'),
        t('quota.col.after'),
        t('quota.col.status'),
      ],
      rows.map((e) => [
        e.reference,
        formatDate(e.fellingDate, locale),
        e.siteName,
        e.species,
        e.logCount,
        e.volumeM3,
        e.remainingAfterM3,
        t(`quota.status.${e.status}`),
      ]),
    );
  }

  const exportButton = (
    <Button variant="primary" rightIcon={<Icon name="download" />} onClick={exportCsv} disabled={!rows.length}>
      {t('ui.exportCsv')}
    </Button>
  );

  return (
    <PageBody>
      <PageHeader
        title={t('quota.title')}
        description={t('quota.description')}
        actions={
          canCreate && (
            <Button
              leftIcon={<Icon name="plus" />}
              onClick={openDialog}
              disabled={!canRecord}
              title={blockedReason ? t(blockedReason) : undefined}
            >
              {t('quota.record')}
            </Button>
          )
        }
      />

      <div className={styles.viewTabs}>
        <Tabs<'permit' | 'blocked'>
          idPrefix="quota"
          label={t('quota.viewsLabel')}
          value={view}
          onChange={(v) => setView(v === 'permit' ? null : v, { replace: true })}
          tabs={[
            { id: 'permit', label: t('quota.tab.permit') },
            { id: 'blocked', label: t('quota.tab.blocked') },
          ]}
        />
      </div>

      {view === 'blocked' ? (
        <TabPanel idPrefix="quota" id="blocked">
          <BlockedAttemptsView />
        </TabPanel>
      ) : (
        <TabPanel idPrefix="quota" id="permit">
          <div className={styles.picker}>
            <SelectField
              label={t('quota.permit')}
              options={permits.map((p) => ({
                value: p.id,
                label: `${p.reference} · ${p.siteName}${p.status === 'ACTIVE' ? '' : ` (${t('quota.notActive')})`}`,
              }))}
              value={selectedPermitId}
              onChange={(e) => {
                setChosen(e.target.value, { replace: true });
                setSaved('');
              }}
              disabled={permits.length === 0}
            />
          </div>

          <div className={styles.stack}>
            {error != null && (
              <Callout tone="crit" title={t('quota.loadFailed')}>
                {t('quota.loadFailedText')}{' '}
                <Button variant="ghost" size="sm" onClick={refresh}>
                  {t('status.error.retry')}
                </Button>
              </Callout>
            )}
            {saved && (
              <div aria-live="polite">
                <Callout tone="ok">{saved}</Callout>
              </div>
            )}

            {loading ? (
              <p role="status">{t('common.loading')}</p>
            ) : !permit ? (
              <EmptyState icon="file" title={t('quota.noPermits')} text={t('quota.noPermitsHint')} />
            ) : (
              <>
                {expired && (
                  <Callout tone="crit" title={t('quota.expiredTitle')}>
                    {today > permit.validUntil
                      ? t('quota.expiredOn', { permit: permit.reference, date: formatDate(permit.validUntil, locale) })
                      : t('quota.inactive', { permit: permit.reference })}
                  </Callout>
                )}
                {!expired && exhausted && (
                  <Callout tone="crit" title={t('quota.exhaustedTitle')}>
                    {t('quota.exhaustedText', { permit: permit.reference })}
                  </Callout>
                )}
                {!expired && !exhausted && percent >= 90 && (
                  <Callout tone="warn" title={t('quota.almostTitle')}>
                    {t('quota.almostText', {
                      remaining: m3(remaining),
                      percent: formatM3(100 - percent, locale),
                      permit: permit.reference,
                    })}
                  </Callout>
                )}
                {!expired && daysLeft <= 30 && (
                  <Callout tone="warn" title={t('quota.expiresSoonTitle', { days: daysLeft })}>
                    {t('quota.expiresSoonText', {
                      permit: permit.reference,
                      date: formatDate(permit.validUntil, locale),
                    })}
                  </Callout>
                )}

                <StatTiles
                  label={t('ui.summary')}
                  tiles={[
                    {
                      id: 'permit',
                      icon: 'file',
                      label: t('quota.kpi.permit'),
                      value: <span className={styles.mono}>{permit.reference}</span>,
                      tone: expired ? 'crit' : daysLeft <= 30 ? 'warn' : 'ok',
                      hint: (
                        <>
                          {permit.siteName} · {permit.species.join(', ')}
                          <br />
                          <Badge tone={expired ? 'crit' : daysLeft <= 30 ? 'warn' : 'ok'}>
                            {expired
                              ? t('quota.notActive')
                              : t('quota.validUntil', { date: formatDate(permit.validUntil, locale) })}
                          </Badge>
                        </>
                      ),
                    },
                    {
                      id: 'allocated',
                      icon: 'chart',
                      label: t('quota.kpi.allocated'),
                      value: m3(allocated),
                      hint: t('quota.kpi.allocatedHint'),
                    },
                    {
                      id: 'used',
                      icon: 'axe',
                      label: t('quota.kpi.used'),
                      value: m3(used),
                      hint: t('quota.kpi.usedHint', { percent: formatM3(percent, locale), count: approvedCount }),
                    },
                    {
                      id: 'remaining',
                      icon: 'tree',
                      label: t('quota.kpi.remaining'),
                      value: m3(remaining),
                      tone: tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : 'crit',
                      hint: (
                        <Meter
                          value={Math.min(100, percent)}
                          label={t('ui.percentUsed', { percent: formatM3(percent, locale) })}
                          warnAt={80}
                          critAt={100}
                        />
                      ),
                    },
                  ]}
                />

                <section aria-labelledby="entries-title">
                  <h2 id="entries-title" className={styles.sectionTitle}>
                    {t('quota.entriesTitle')}
                  </h2>
                  <p className={styles.sectionText}>{t('quota.entriesText')}</p>
                  <FilterBar
                    search={{
                      label: t('common.search'),
                      value: search,
                      onChange: setSearch,
                      placeholder: t('quota.searchHint'),
                    }}
                    activeCount={status ? 1 : 0}
                    onClear={status || search ? () => (setStatus(''), setSearch('')) : undefined}
                    summary={t('ui.showing', { count: rows.length, total: permitEntries.length })}
                    actions={isPhone ? undefined : exportButton}
                  >
                    <div className={styles.filterRow}>
                      <SelectField
                        label={t('quota.col.status')}
                        value={status}
                        onChange={(e) => setStatus(e.target.value as StatusFilter)}
                        options={[
                          { value: '', label: t('quota.allStatuses', { count: permitEntries.length }) },
                          { value: 'APPROVED', label: `${t('quota.status.APPROVED')} (${approvedCount})` },
                          { value: 'BLOCKED', label: `${t('quota.status.BLOCKED')} (${blockedCount})` },
                        ]}
                      />
                      {isPhone && exportButton}
                    </div>
                  </FilterBar>

                  <DataTable
                    caption={t('quota.entriesTitle')}
                    minWidth={820}
                    empty={
                      permitEntries.length === 0 ? (
                        <EmptyState
                          icon="axe"
                          title={t('quota.noEntries', { remaining: m3(remaining) })}
                          text={t('quota.noEntriesHint')}
                          action={
                            canRecord && (
                              <Button leftIcon={<Icon name="plus" />} onClick={openDialog}>
                                {t('quota.recordFirst')}
                              </Button>
                            )
                          }
                        />
                      ) : (
                        <EmptyState title={t('ui.noMatch')} text={t('ui.noMatchHint')} />
                      )
                    }
                  >
                    <thead>
                      <tr>
                        <th scope="col">{t('quota.col.entry')}</th>
                        <th scope="col">{t('quota.col.date')}</th>
                        <th scope="col">{t('quota.col.site')}</th>
                        <th scope="col">{t('quota.col.species')}</th>
                        <th scope="col" className={tableStyles.num}>
                          {t('quota.col.volume')}
                        </th>
                        <th scope="col" className={tableStyles.num}>
                          {t('quota.col.after')}
                        </th>
                        <th scope="col">{t('quota.col.status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((e) => (
                        <EntryRow key={e.id} entry={e} />
                      ))}
                    </tbody>
                  </DataTable>
                </section>
                <p className={styles.ruleNote}>{t('quota.ruleNote')}</p>
              </>
            )}
          </div>
        </TabPanel>
      )}

      <RecordFellingDialog
        key={dialogKey}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        permits={permits}
        defaultPermitId={selectedPermitId}
        onRecorded={(result) => {
          setChosen(result.permit.id, { replace: true });
          setSaved(t('quota.saved', { entry: result.entry.reference, remaining: m3(result.entry.remainingAfterM3) }));
          refresh();
        }}
        onStale={refresh}
      />
    </PageBody>
  );
}

function EntryRow({ entry }: { entry: FellingEntry }) {
  const t = useT();
  const locale = useLocale();
  const blocked = entry.status === 'BLOCKED';
  return (
    <tr className={blocked ? tableStyles.rowCrit : tableStyles.rowOk}>
      <td className={tableStyles.mono}>{entry.reference}</td>
      <td>{formatDate(entry.fellingDate, locale)}</td>
      <td>{entry.siteName}</td>
      <td>
        {entry.species}
        <span className={tableStyles.sub}>{t('quota.logs', { count: entry.logCount })}</span>
      </td>
      <td className={tableStyles.num}>{formatM3(entry.volumeM3, locale)}</td>
      <td className={tableStyles.num}>{formatM3(entry.remainingAfterM3, locale)}</td>
      <td>
        <Badge tone={blocked ? 'crit' : 'ok'}>{t(`quota.status.${entry.status}`)}</Badge>
        {blocked && <span className={tableStyles.sub}>{blockedReasonText(entry, t)}</span>}
      </td>
    </tr>
  );
}