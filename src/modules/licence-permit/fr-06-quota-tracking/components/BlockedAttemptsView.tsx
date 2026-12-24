'use client';

import { useEffect, useMemo, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { downloadCsv } from '@/shared/lib/csv';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { listBlockedFellingAttempts } from '../api/quota.api';
import type { FellingEntry } from '../types/quota.types';
import { formatM3 } from '../utils/format';

import styles from './QuotaTracking.module.css';

type Period = 'MONTH' | 'YEAR' | 'ALL';

/** Why an attempt was blocked, in the reader's language when the server sent a code. */
export function blockedReasonText(entry: FellingEntry, t: (key: string) => string): string {
  return entry.blockedCode ? t(`quota.failure.${entry.blockedCode}`) : (entry.blockedReason ?? '');
}

/**
 * BR-01 register: every felling entry the server refused because the permit had too little quota
 * left. Nothing here can be edited; it is the record compliance officers and auditors check.
 */
export function BlockedAttemptsView() {
  const t = useT();
  const locale = useLocale();
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [items, setItems] = useState<FellingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [permit, setPermit] = useState('');
  const [period, setPeriod] = useState<Period>('MONTH');

  useEffect(() => {
    let cancelled = false;
    listBlockedFellingAttempts()
      .then((list) => !cancelled && setItems(list))
      .catch(() => !cancelled && setFailed(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const today = companyToday();
  const permits = useMemo(() => [...new Set(items.map((i) => i.permitId))].sort(), [items]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = period === 'MONTH' ? today.slice(0, 7) : period === 'YEAR' ? today.slice(0, 4) : '';
    return items.filter(
      (e) =>
        (!from || e.recordedAt.slice(0, from.length) === from) &&
        (!permit || e.permitId === permit) &&
        (!q || [e.reference, e.permitId, e.siteName, e.species, e.recordedBy].some((v) => v.toLowerCase().includes(q))),
    );
  }, [items, search, permit, period, today]);

  const activeFilters = [search.trim(), permit, period !== 'MONTH'].filter(Boolean).length;

  function exportCsv() {
    downloadCsv(
      'blocked-felling-attempts',
      [
        t('quota.blocked.col.when'),
        t('quota.col.entry'),
        t('quota.permit'),
        t('quota.col.site'),
        t('quota.col.species'),
        t('quota.col.volume'),
        t('quota.blocked.col.left'),
        t('quota.blocked.col.reason'),
        t('quota.blocked.col.by'),
      ],
      rows.map((e) => [
        formatDateTime(e.recordedAt, locale),
        e.reference,
        e.permitId,
        e.siteName,
        e.species,
        e.volumeM3,
        e.remainingAfterM3,
        blockedReasonText(e, t),
        e.recordedBy,
      ]),
    );
  }

  const exportButton = (
    <Button variant="primary" rightIcon={<Icon name="download" />} onClick={exportCsv} disabled={!rows.length}>
      {t('ui.exportCsv')}
    </Button>
  );

  return (
    <section aria-labelledby="blocked-title" className={styles.stack}>
      <div>
        <h2 id="blocked-title" className={styles.sectionTitle}>
          {t('quota.blocked.title')}
        </h2>
        <p className={styles.sectionText}>{t('quota.blocked.text')}</p>
      </div>

      {failed && <Callout tone="crit">{t('common.loadError')}</Callout>}

      <FilterBar
        search={{
          label: t('common.search'),
          value: search,
          onChange: setSearch,
          placeholder: t('quota.blocked.searchHint'),
        }}
        activeCount={activeFilters}
        onClear={
          activeFilters
            ? () => {
                setSearch('');
                setPermit('');
                setPeriod('MONTH');
              }
            : undefined
        }
        summary={t('ui.showing', { count: rows.length, total: items.length })}
        actions={isPhone ? undefined : exportButton}
      >
        <SelectField
          label={t('quota.blocked.period')}
          value={period}
          onChange={(e) => setPeriod(e.target.value as Period)}
          options={[
            { value: 'MONTH', label: t('ui.period.MONTH') },
            { value: 'YEAR', label: t('ui.period.YEAR') },
            { value: 'ALL', label: t('common.all') },
          ]}
        />
        <div className={styles.filterRow}>
          <SelectField
            label={t('quota.permit')}
            value={permit}
            onChange={(e) => setPermit(e.target.value)}
            options={[{ value: '', label: t('common.all') }, ...permits.map((p) => ({ value: p, label: p }))]}
          />
          {isPhone && exportButton}
        </div>
      </FilterBar>

      {loading ? (
        <p role="status">{t('common.loading')}</p>
      ) : (
        <DataTable
          caption={t('quota.blocked.title')}
          minWidth={900}
          empty={
            <EmptyState
              icon="shield"
              title={items.length === 0 ? t('quota.blocked.none') : t('ui.noMatch')}
              text={items.length === 0 ? t('quota.blocked.noneHint') : t('ui.noMatchHint')}
            />
          }
        >
          <thead>
            <tr>
              <th scope="col">{t('quota.blocked.col.when')}</th>
              <th scope="col">{t('quota.permit')}</th>
              <th scope="col">{t('quota.col.species')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('quota.col.volume')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('quota.blocked.col.left')}
              </th>
              <th scope="col">{t('quota.blocked.col.reason')}</th>
              <th scope="col">{t('quota.blocked.col.by')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className={tableStyles.rowCrit}>
                <td>
                  {formatDate(e.recordedAt, locale)}
                  <span className={`${tableStyles.sub} ${tableStyles.mono}`}>{e.reference}</span>
                </td>
                <td>
                  <span className={tableStyles.mono}>{e.permitId}</span>
                  <span className={tableStyles.sub}>{e.siteName}</span>
                </td>
                <td>
                  {e.species}
                  <span className={tableStyles.sub}>{t('quota.logs', { count: e.logCount })}</span>
                </td>
                <td className={tableStyles.num}>{formatM3(e.volumeM3, locale)}</td>
                <td className={tableStyles.num}>{formatM3(e.remainingAfterM3, locale)}</td>
                <td>
                  <Badge tone="crit">{t('quota.status.BLOCKED')}</Badge>
                  <span className={tableStyles.sub}>{blockedReasonText(e, t)}</span>
                </td>
                <td>{e.recordedBy}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </section>
  );
}