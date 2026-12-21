'use client';

/**
 * FR-17 · Log IDs and QR tags. Tag the logs of each felled tree (FR-16), then download the tags as
 * a print-ready A4 PDF to print and fix on the logs. Each tag's QR holds the log ID (BR-03), which
 * transport, the yard and the sawmill scan. Correct a size with a reason or void a log; never delete
 * (BR-09). The open log and the form are in the address (?log=…, ?tag=new&tree=TREE-031) so the
 * browser Back button closes them and FR-16 can link straight to a tree.
 */
import { useEffect, useMemo, useState } from 'react';

import { listFelledTrees } from '@/modules/felling/fr-16-felled-trees';
import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { getCompanyName } from '@/shared/lib/system-settings';
import { formatDateTime } from '@/shared/lib/format';
import { downloadQrTags } from '@/web-requirements/wr-07-printing';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { markTagsPrinted, voidLogTag } from '../api/log-tags.api';
import { useLogTags } from '../hooks/useLogTags';
import { REASON_MIN } from '../schemas/log-tags.schema';
import type { LogTag, LogTagStatus } from '../types/log-tags.types';

import { LogTagDialog } from './LogTagDialog';
import styles from './LogTags.module.css';
import { m3, tagFor } from './status';
import { TagLogsDialog } from './TagLogsDialog';

const AREA: Area = 'trees-felling';
type Printed = '' | 'NOT_PRINTED' | 'PRINTED';

export function LogTagsPage() {
  const t = useT();
  const locale = useLocale();
  const { user } = useSession();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const { items, loading, error, reload } = useLogTags();

  const [treeParam] = useUrlParam('tree');
  const [legacyTreeParam] = useUrlParam('treeId');
  const linkedTree = treeParam ?? legacyTreeParam ?? '';
  const [search, setSearch] = useState(linkedTree);
  const [printed, setPrinted] = useState<Printed>('');
  const [status, setStatus] = useState<LogTagStatus | ''>('ACTIVE');
  const [species, setSpecies] = useState('');
  const [permit, setPermit] = useState('');
  const [message, setMessage] = useState('');
  const [printing, setPrinting] = useState(false);
  const [voiding, setVoiding] = useState<LogTag | null>(null);
  const [voidError, setVoidError] = useState('');
  const [awaiting, setAwaiting] = useState<number | null>(null);
  const [openId, setOpenId] = useUrlParam('log');
  const [form, setForm] = useUrlParam('tag');

  // Felled trees still waiting for their logs to be tagged (FR-16).
  useEffect(() => {
    let cancelled = false;
    listFelledTrees()
      .then((list) => {
        if (!cancelled) setAwaiting(list.filter((r) => r.status === 'PENDING_LOGS').length);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [items]);

  const options = useMemo(() => {
    const unique = (list: string[]) => [...new Set(list.filter(Boolean))].sort();
    return { species: unique(items.map((l) => l.species)), permits: unique(items.map((l) => l.permitId)) };
  }, [items]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (l) =>
        (!q ||
          `${l.logId} ${l.treeId} ${l.felledRef} ${l.species} ${l.permitId} ${l.siteLot} ${l.createdBy}`
            .toLowerCase()
            .includes(q)) &&
        (!status || l.status === status) &&
        (!species || l.species === species) &&
        (!permit || l.permitId === permit) &&
        (!printed || (printed === 'PRINTED' ? l.printCount > 0 : l.printCount === 0)),
    );
  }, [items, search, status, species, permit, printed]);

  const activeCount = [printed, species, permit, status !== 'ACTIVE' ? 'x' : ''].filter(Boolean).length;
  const filtered = activeCount > 0 || search.trim() !== '';
  function clearFilters() {
    setSearch('');
    setPrinted('');
    setStatus('ACTIVE');
    setSpecies('');
    setPermit('');
  }

  const active = items.filter((l) => l.status === 'ACTIVE');
  const toPrint = active.filter((l) => l.printCount === 0);
  const printable = rows.filter((l) => l.status === 'ACTIVE');
  const openLog = openId ? items.find((l) => l.id === openId) : undefined;
  const me = user?.fullName ?? '';

  /** Downloads the tags PDF for these logs and counts them as printed. */
  async function printTags(logs: LogTag[], name: string) {
    if (logs.length === 0) return;
    setPrinting(true);
    try {
      await downloadQrTags(name, {
        title: t('logTags.pdf.title'),
        subtitle: t('logTags.pdf.subtitle', { count: logs.length, company: getCompanyName() || 'TimberTrack' }),
        footer: getCompanyName() || 'TimberTrack',
        tags: logs.map((l) => tagFor(l, t)),
      });
      await markTagsPrinted(
        logs.map((l) => l.id),
        me,
      );
      reload();
      setMessage(t('logTags.done.printed', { count: logs.length }));
    } catch {
      setMessage(t('ui.pdfFailed'));
    } finally {
      setPrinting(false);
    }
  }

  function actionsFor(l: LogTag): RowMenuItem[] {
    const actions: RowMenuItem[] = [{ label: t('logTags.viewTag'), icon: 'eye', onSelect: () => setOpenId(l.id) }];
    if (l.status === 'VOIDED') return actions;
    actions.push({
      label: t('logTags.downloadTag'),
      icon: 'download',
      onSelect: () => void printTags([l], `log-tag-${l.logId}`),
    });
    actions.push({
      label: t('logTags.downloadTreeTags', { tree: l.treeId }),
      icon: 'tree',
      onSelect: () =>
        void printTags(
          active.filter((x) => x.felledRecordId === l.felledRecordId).sort((a, b) => a.sequence - b.sequence),
          `log-tags-${l.treeId}`,
        ),
    });
    if (canEdit) {
      actions.push({ label: t('logTags.void'), icon: 'blocked', danger: true, onSelect: () => setVoiding(l) });
    }
    return actions;
  }

  function exportCsv() {
    const file = downloadCsv(
      'log-tags',
      [
        t('logTags.col.log'),
        t('logTags.field.felledTree'),
        t('logTags.col.tree'),
        t('logTags.col.species'),
        t('logTags.col.permit'),
        t('logTags.col.site'),
        t('logTags.field.length'),
        t('logTags.field.diameter'),
        t('logTags.col.volume'),
        t('logTags.col.tag'),
        t('logTags.col.status'),
        t('logTags.col.taggedBy'),
      ],
      rows.map((l) => [
        l.logId,
        l.felledRef,
        l.treeId,
        l.species,
        l.permitId,
        l.siteLot,
        l.length,
        l.diameter,
        l.volumeM3,
        l.printCount,
        t(`logTags.status.${l.status}`),
        l.createdBy,
      ]),
    );
    setMessage(t('ui.downloaded', { file }));
  }

  return (
    <PageBody>
      <PageHeader
        title={t('logTags.title')}
        description={t('logTags.intro')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => setForm('new')}>
              {t('logTags.tagLogs')}
            </Button>
          )
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <StatTiles
        label={t('logTags.tilesLabel')}
        tiles={[
          {
            id: 'logs',
            label: t('logTags.tile.logs'),
            value: active.length,
            icon: 'box',
            hint: t('logTags.tile.logsHint', { volume: m3(active.reduce((sum, l) => sum + l.volumeM3, 0)) }),
            active: printed === '' && status === 'ACTIVE',
            onClick: () => {
              setPrinted('');
              setStatus('ACTIVE');
            },
          },
          {
            id: 'toPrint',
            label: t('logTags.tile.toPrint'),
            value: toPrint.length,
            icon: 'file',
            tone: toPrint.length > 0 ? 'warn' : 'ok',
            hint: t('logTags.tile.toPrintHint'),
            active: printed === 'NOT_PRINTED',
            onClick: () => {
              setStatus('ACTIVE');
              setPrinted(printed === 'NOT_PRINTED' ? '' : 'NOT_PRINTED');
            },
          },
          {
            id: 'awaiting',
            label: t('logTags.tile.awaiting'),
            value: awaiting ?? '…',
            icon: 'tree',
            tone: awaiting ? 'warn' : 'ok',
            hint: canCreate ? t('logTags.tile.awaitingHint') : t('logTags.tile.awaitingRead'),
            onClick: canCreate && awaiting ? () => setForm('new') : undefined,
          },
          {
            id: 'voided',
            label: t('logTags.status.VOIDED'),
            value: items.length - active.length,
            icon: 'blocked',
            hint: t('logTags.tile.voidedHint'),
            active: status === 'VOIDED',
            onClick: () => setStatus(status === 'VOIDED' ? 'ACTIVE' : 'VOIDED'),
          },
        ]}
      />

      <FilterBar
        search={{
          label: t('common.search'),
          value: search,
          onChange: setSearch,
          placeholder: t('logTags.searchPlaceholder'),
        }}
        activeCount={activeCount}
        onClear={filtered ? clearFilters : undefined}
        summary={t('ui.showing', { count: rows.length, total: items.length })}
        actions={
          <>
            <Button
              leftIcon={<Icon name="download" />}
              onClick={() => void printTags(printable, 'log-tags')}
              disabled={printable.length === 0 || printing}
            >
              {printing ? t('ui.preparingPdf') : t('logTags.downloadShown', { count: printable.length })}
            </Button>
            <Button
              variant="secondary"
              leftIcon={<Icon name="download" />}
              onClick={exportCsv}
              disabled={rows.length === 0}
            >
              {t('ui.exportCsv')}
            </Button>
          </>
        }
      >
        <SelectField
          label={t('logTags.col.tag')}
          value={printed}
          onChange={(e) => setPrinted(e.target.value as Printed)}
          placeholder={t('common.all')}
          options={[
            { value: 'NOT_PRINTED', label: t('logTags.notPrinted') },
            { value: 'PRINTED', label: t('logTags.printed') },
          ]}
        />
        <SelectField
          label={t('logTags.col.species')}
          value={species}
          onChange={(e) => setSpecies(e.target.value)}
          placeholder={t('common.all')}
          options={options.species.map((s) => ({ value: s, label: s }))}
        />
        <SelectField
          label={t('logTags.col.permit')}
          value={permit}
          onChange={(e) => setPermit(e.target.value)}
          placeholder={t('common.all')}
          options={options.permits.map((p) => ({ value: p, label: p }))}
        />
        <SelectField
          label={t('logTags.col.status')}
          value={status}
          onChange={(e) => setStatus(e.target.value as LogTagStatus | '')}
          placeholder={t('common.all')}
          options={(['ACTIVE', 'VOIDED'] as const).map((s) => ({ value: s, label: t(`logTags.status.${s}`) }))}
        />
      </FilterBar>

      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {loading ? (
        <p className={styles.loading}>{t('common.loading')}</p>
      ) : (
        <DataTable
          caption={t('logTags.title')}
          minWidth={900}
          empty={
            <EmptyState
              icon="box"
              title={filtered ? t('ui.noMatch') : t('logTags.empty')}
              text={filtered ? t('ui.noMatchHint') : t('logTags.emptyHint')}
              action={
                filtered ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    {t('ui.clearFilters')}
                  </Button>
                ) : undefined
              }
            />
          }
        >
          <thead>
            <tr>
              <th scope="col">{t('logTags.col.log')}</th>
              <th scope="col">{t('logTags.col.tree')}</th>
              <th scope="col">{t('logTags.col.site')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('logTags.col.size')}
              </th>
              <th scope="col">{t('logTags.col.tag')}</th>
              <th scope="col">{t('logTags.col.status')}</th>
              <th scope="col" className={tableStyles.actions}>
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id} className={l.status === 'VOIDED' ? styles.rowVoided : undefined}>
                <td>
                  <button type="button" className={tableStyles.ref} onClick={() => setOpenId(l.id)}>
                    {l.logId}
                  </button>
                  <span className={tableStyles.sub}>{t('logTags.nOf', { n: l.sequence, of: l.ofLogs })}</span>
                </td>
                <td>
                  <span className={tableStyles.mono}>{l.treeId}</span>
                  <span className={tableStyles.sub}>
                    {l.species} · {l.felledRef}
                  </span>
                </td>
                <td>
                  {l.siteLot}
                  <span className={[tableStyles.sub, tableStyles.mono].join(' ')}>{l.permitId}</span>
                </td>
                <td className={tableStyles.num}>
                  {t('felledTrees.sizeValue', { length: l.length, diameter: l.diameter })}
                  <span className={tableStyles.sub}>{t('felledTrees.volumeValue', { volume: m3(l.volumeM3) })}</span>
                </td>
                <td>
                  <Badge tone={l.printCount > 0 ? 'ok' : 'warn'}>
                    {l.printCount > 0 ? t('logTags.printed') : t('logTags.notPrinted')}
                  </Badge>
                  {l.lastPrintedAt && (
                    <span className={tableStyles.sub}>{formatDateTime(l.lastPrintedAt, locale)}</span>
                  )}
                </td>
                <td>
                  <Badge tone={l.status === 'ACTIVE' ? 'ok' : 'neutral'}>{t(`logTags.status.${l.status}`)}</Badge>
                </td>
                <td className={tableStyles.actions}>
                  <RowMenu label={t('common.moreActions', { name: l.logId })} items={actionsFor(l)} />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      {canCreate && form === 'new' && (
        <TagLogsDialog
          initialTreeId={linkedTree || undefined}
          onClose={() => setForm(null)}
          onSaved={(logs) => {
            reload();
            setSearch(logs[0]?.treeId ?? '');
            setMessage(
              t('logTags.done.tagged', {
                count: logs.length,
                tree: logs[0]?.treeId ?? '',
                first: logs[0]?.logId ?? '',
              }),
            );
            void printTags(logs, `log-tags-${logs[0]?.treeId ?? 'new'}`);
          }}
        />
      )}
      {openLog && (
        <LogTagDialog
          log={openLog}
          canEdit={canEdit}
          onClose={() => setOpenId(null)}
          onPrint={() => printTags([openLog], `log-tag-${openLog.logId}`)}
          onSaved={(saved) => {
            reload();
            setMessage(t('logTags.done.corrected', { id: saved.logId }));
          }}
        />
      )}
      <ConfirmDialog
        open={voiding !== null}
        onClose={() => setVoiding(null)}
        onConfirm={async (reason) => {
          if (!voiding) return;
          setVoidError('');
          if (reason.trim().length < REASON_MIN) throw new Error('REASON');
          let saved;
          try {
            saved = await voidLogTag(voiding.id, reason, me);
          } catch (error) {
            // e.g. MOVED: the log is already in transit or at the yard.
            const code = (error as { code?: string })?.code;
            setVoidError(code ? t(`logTags.failure.${code}`) : t('common.saveError'));
            throw error;
          }
          reload();
          setMessage(t('logTags.done.voided', { id: saved.logId }));
        }}
        title={voiding ? t('logTags.confirmVoid.title', { id: voiding.logId }) : ''}
        description={t('logTags.confirmVoid.text')}
        confirmLabel={t('logTags.void')}
        tone="danger"
        reason={{
          label: t('felledTrees.field.reason'),
          required: true,
          hint: t('felledTrees.form.reasonHint', { min: REASON_MIN }),
        }}
        errorText={voidError || t('felledTrees.error.reason', { min: REASON_MIN })}
      />
    </PageBody>
  );
}
