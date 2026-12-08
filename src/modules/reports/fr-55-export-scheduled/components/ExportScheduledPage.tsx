'use client';

/**
 * FR-55 · S-20.1 Scheduled reports, S-20.3 Run history & delivery log, S-20.4 Export centre.
 * Schedules are paused, never deleted, so their delivery history stays (BR-09).
 */
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { Tabs } from '@/shared/components/ui/Tabs';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import {
  exportErrorKey,
  loadExports,
  runScheduleNow,
  setScheduleActive,
  type ExportRun,
  type RunStatus,
  type Schedule,
} from '../api/export.api';
import { reportsFor } from '../utils/catalog';
import { nextRun, parseRecipients } from '../utils/schedule';

import { ExportDialog } from './ExportDialog';
import styles from './Exports.module.css';
import { ScheduleDialog } from './ScheduleDialog';
import { useWhen } from './when';

const RUN_TONE: Record<RunStatus, BadgeTone> = { DELIVERED: 'ok', FAILED: 'crit', RUNNING: 'neutral' };

type Popup =
  { kind: 'schedule'; schedule?: Schedule; reportId?: string } | { kind: 'export'; reportId?: string } | null;

export function ExportScheduledPage() {
  return (
    <Suspense fallback={null}>
      <ExportScheduled />
    </Suspense>
  );
}

function ExportScheduled() {
  const t = useT();
  const locale = useLocale();
  const when = useWhen();
  const params = useSearchParams();
  const { user } = useSession();
  const canCreate = usePermission('reports', 'C');
  const canUpdate = usePermission('reports', 'U');
  const reports = reportsFor(user?.permissions, user?.role);
  const exportable = reports.filter((r) => r.source);
  const by = user?.fullName ?? '';

  const [data, setData] = useState<{ schedules: Schedule[]; runs: ExportRun[] } | null>(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const [tab, setTab] = useState<'schedules' | 'history'>('schedules');
  const [popup, setPopup] = useState<Popup>(() => {
    const report = params.get('report') ?? undefined;
    if (params.get('action') === 'schedule' && canCreate) return { kind: 'schedule', reportId: report };
    if (params.get('action') === 'export') return { kind: 'export', reportId: report };
    return null;
  });
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let cancelled = false;
    loadExports()
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const title = (reportId: string) => t(`exports.report.${reportId}.title`);
  const visibleIds = new Set(reports.map((r) => r.id));
  const schedules = (data?.schedules ?? []).filter((s) => visibleIds.has(s.reportId));
  const runs = (data?.runs ?? []).filter((r) => visibleIds.has(r.reportId));
  const failed = runs.filter((r) => r.status === 'FAILED');
  const now = new Date();
  const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const stamp = (at: string) => `${formatDate(at.slice(0, 10), locale)} ${at.slice(11, 16)}`;

  async function act(fn: () => Promise<unknown>, done: string) {
    setActionError('');
    try {
      await fn();
      setMessage(done);
      reload();
    } catch (err) {
      setActionError(t(exportErrorKey(err)));
    }
  }

  function menu(s: Schedule): RowMenuItem[] {
    const items: RowMenuItem[] = [];
    if (canUpdate)
      items.push({
        label: t('exports.schedule.edit'),
        icon: 'edit',
        onSelect: () => setPopup({ kind: 'schedule', schedule: s }),
      });
    if (canCreate) {
      items.push({
        label: t('exports.schedule.runNow'),
        icon: 'refresh',
        onSelect: () => act(() => runScheduleNow(s.id, by), t('exports.schedule.ranMsg', { name: s.name })),
      });
    }
    if (canUpdate) {
      items.push({
        label: t(s.active ? 'exports.schedule.pause' : 'exports.schedule.resume'),
        icon: s.active ? 'blocked' : 'check',
        onSelect: () =>
          act(
            () => setScheduleActive(s.id, !s.active),
            t(s.active ? 'exports.schedule.pausedMsg' : 'exports.schedule.resumedMsg', { name: s.name }),
          ),
      });
    }
    return items;
  }

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('exports.breadcrumb'), href: '/reports' }, { label: t('exports.title') }]}
        title={t('exports.title')}
        description={t('exports.description')}
        actions={
          <>
            {exportable.length > 0 && (
              <Button
                variant="secondary"
                leftIcon={<Icon name="download" />}
                onClick={() => setPopup({ kind: 'export' })}
              >
                {t('exports.now.action')}
              </Button>
            )}
            {canCreate && (
              <Button leftIcon={<Icon name="plus" />} onClick={() => setPopup({ kind: 'schedule' })}>
                {t('exports.schedule.new')}
              </Button>
            )}
          </>
        }
      />

      <div aria-live="polite" className={styles.notices}>
        {!canCreate && <Callout tone="info">{t('exports.readOnly')}</Callout>}
        {message && <Callout tone="ok">{message}</Callout>}
        {actionError && <Callout tone="crit">{actionError}</Callout>}
        {failed.length > 0 && tab === 'schedules' && (
          <Callout tone="warn">
            {t('exports.failedNotice', { count: failed.length })}{' '}
            <button type="button" className={styles.linkBtn} onClick={() => setTab('history')}>
              {t('exports.openHistory')}
            </button>
          </Callout>
        )}
      </div>

      <Tabs
        label={t('ui.tabs')}
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'schedules', label: t('exports.tabs.schedules'), count: schedules.length },
          { id: 'history', label: t('exports.tabs.history'), count: runs.length },
        ]}
      />

      {!data && !error && <p className={styles.muted}>{t('common.loading')}</p>}
      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {data &&
        tab === 'schedules' &&
        (schedules.length === 0 ? (
          <EmptyState
            icon="calendar"
            title={t('exports.schedule.empty')}
            text={t('exports.schedule.emptyHint')}
            action={
              canCreate ? (
                <Button onClick={() => setPopup({ kind: 'schedule' })}>{t('exports.schedule.new')}</Button>
              ) : undefined
            }
          />
        ) : (
          <DataTable caption={t('exports.tabs.schedules')} minWidth={900}>
            <thead>
              <tr>
                <th scope="col">{t('exports.col.schedule')}</th>
                <th scope="col">{t('exports.col.when')}</th>
                <th scope="col">{t('exports.col.recipients')}</th>
                <th scope="col">{t('exports.col.next')}</th>
                <th scope="col">{t('exports.col.last')}</th>
                <th scope="col">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {schedules.map((s) => {
                const last = runs.find((r) => r.scheduleId === s.id);
                const emails = parseRecipients(s.recipients).valid;
                const next = nextRun(s, companyToday(), nowTime);
                const items = menu(s);
                return (
                  <tr key={s.id}>
                    <td>
                      <span className={tableStyles.strong}>{s.name}</span>
                      <span className={tableStyles.sub}>
                        {title(s.reportId)} · {t(`exports.format.${s.format}`)}
                      </span>
                    </td>
                    <td>
                      {when(s)}
                      <span className={tableStyles.sub}>{t(`exports.coverage.${s.coverage}`)}</span>
                    </td>
                    <td>
                      {emails[0]}
                      {emails.length > 1 && (
                        <span className={tableStyles.sub}>{t('exports.andMore', { count: emails.length - 1 })}</span>
                      )}
                    </td>
                    <td>
                      {s.active ? (
                        `${formatDate(next.date, locale)} ${next.time}`
                      ) : (
                        <Badge tone="neutral">{t('exports.schedule.paused')}</Badge>
                      )}
                    </td>
                    <td>
                      {last ? (
                        <>
                          <Badge tone={RUN_TONE[last.status]}>{t(`exports.run.${last.status}`)}</Badge>
                          <span className={tableStyles.sub}>{stamp(last.at)}</span>
                        </>
                      ) : (
                        <span className={styles.muted}>{t('exports.never')}</span>
                      )}
                    </td>
                    <td className={tableStyles.actions}>
                      {items.length > 0 && <RowMenu label={t('common.moreActions', { name: s.name })} items={items} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        ))}

      {data &&
        tab === 'history' &&
        (runs.length === 0 ? (
          <EmptyState icon="inbox" title={t('exports.history.empty')} text={t('exports.history.emptyHint')} />
        ) : (
          <DataTable caption={t('exports.tabs.history')} minWidth={900}>
            <thead>
              <tr>
                <th scope="col">{t('exports.col.when')}</th>
                <th scope="col">{t('exports.col.report')}</th>
                <th scope="col">{t('exports.col.delivery')}</th>
                <th scope="col" className={tableStyles.num}>
                  {t('exports.col.size')}
                </th>
                <th scope="col">{t('exports.col.status')}</th>
                <th scope="col">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => {
                const schedule = schedules.find((s) => s.id === r.scheduleId);
                return (
                  <tr key={r.id} className={r.status === 'FAILED' ? tableStyles.rowCrit : undefined}>
                    <td>{stamp(r.at)}</td>
                    <td>
                      <span className={tableStyles.strong}>{schedule?.name ?? title(r.reportId)}</span>
                      <span className={tableStyles.sub}>
                        {title(r.reportId)} · {t(`exports.format.${r.format}`)}
                      </span>
                    </td>
                    <td>
                      {r.scheduleId
                        ? t('exports.history.emailed', { count: parseRecipients(r.recipients).valid.length })
                        : t('exports.history.downloaded', { name: r.by })}
                    </td>
                    <td className={tableStyles.num}>
                      {r.sizeKb ? `${r.sizeKb} KB` : '—'}
                      {r.rows !== undefined && (
                        <span className={tableStyles.sub}>{t('exports.history.rows', { count: r.rows })}</span>
                      )}
                    </td>
                    <td className={styles.statusCell}>
                      <Badge tone={RUN_TONE[r.status]}>{t(`exports.run.${r.status}`)}</Badge>
                      {r.error && <span className={tableStyles.sub}>{t(`exports.runError.${r.error}`)}</span>}
                    </td>
                    <td className={tableStyles.actions}>
                      {r.status === 'FAILED' && schedule && canCreate && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            act(
                              () => runScheduleNow(schedule.id, by),
                              t('exports.schedule.ranMsg', { name: schedule.name }),
                            )
                          }
                        >
                          {t('exports.history.retry')}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        ))}

      <p className={styles.rule}>{t('exports.ruleNote')}</p>

      {popup?.kind === 'schedule' && (
        <ScheduleDialog
          reports={reports}
          schedule={popup.schedule}
          defaultReportId={popup.reportId}
          by={by}
          onClose={() => setPopup(null)}
          onSaved={(s) => {
            setMessage(t('exports.schedule.savedMsg', { name: s.name }));
            setTab('schedules');
            reload();
          }}
        />
      )}
      {popup?.kind === 'export' && (
        <ExportDialog
          reports={exportable}
          defaultReportId={popup.reportId}
          by={by}
          onClose={() => setPopup(null)}
          onDone={(m) => {
            setMessage(m);
            reload();
          }}
        />
      )}
    </PageBody>
  );
}
