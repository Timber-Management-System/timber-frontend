'use client';

/**
 * FR-12 · Tree approval. The queue is every tree from the FR-11 survey with its lot, permit and the
 * approval checks (BR-01 quota, BR-02 protected, BR-06 permit valid, BR-07 a second person). Only an
 * approved tree can be felled (FR-15 / FR-16). Approving needs the "A" permission on trees & felling.
 * The tree under review is in the address (?tree=…), so the browser Back button closes it.
 */
import { useMemo, useState } from 'react';

import { DirectionsLink, hasLocation } from '@/web-requirements/wr-06-map-view';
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
import { formatDate } from '@/shared/lib/format';
import { directionsUrl } from '@/web-requirements/wr-06-map-view';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { ApprovalError, approveTree, getApprovalChecks, rejectTree, reopenTree } from '../api/trees';
import { useTrees } from '../hooks/useTrees';
import { allPassed, REASON_MIN, reasonOk } from '../schemas/approval-checks';
import type { ApprovalStatus, Tree } from '../types/tree';

import styles from './TreeApproval.module.css';
import { APPROVAL_STATUSES, m3, STATUS_ICON, STATUS_TONE } from './status';
import { TreeReviewDialog } from './TreeReviewDialog';

const AREA: Area = 'trees-felling';

type Decision = { kind: 'approve' | 'reject' | 'reopen'; tree: Tree };
type ChecksFilter = '' | 'PASS' | 'FAIL';

export function ApprovalTable() {
  const t = useT();
  const locale = useLocale();
  const { user } = useSession();
  const me = user?.fullName ?? '';
  const canApprove = usePermission(AREA, 'A');
  const { trees, loading, error, reload } = useTrees();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ApprovalStatus | ''>('PENDING');
  const [lot, setLot] = useState('');
  const [species, setSpecies] = useState('');
  const [permit, setPermit] = useState('');
  const [surveyor, setSurveyor] = useState('');
  const [checksFilter, setChecksFilter] = useState<ChecksFilter>('');
  const [message, setMessage] = useState('');
  const [decision, setDecision] = useState<Decision | null>(null);
  const [decisionError, setDecisionError] = useState('');
  const [openId, setOpenId] = useUrlParam('tree');

  // The checks as the signed-in approver would see them (adds the four-eyes check).
  const checksOf = useMemo(() => {
    const map = new Map(trees.map((tree) => [tree.id, getApprovalChecks(tree, canApprove ? me : undefined)]));
    return (tree: Tree) => map.get(tree.id) ?? [];
  }, [trees, canApprove, me]);
  const ready = (tree: Tree) => tree.status === 'PENDING' && allPassed(checksOf(tree));

  const options = useMemo(() => {
    const unique = (list: string[]) => [...new Set(list.filter(Boolean))].sort();
    return {
      lots: unique(trees.map((x) => x.lot)),
      species: unique(trees.map((x) => x.species)),
      permits: unique(trees.map((x) => x.permitId)),
      surveyors: unique(trees.map((x) => x.surveyedBy)),
    };
  }, [trees]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trees.filter(
      (x) =>
        (!q || `${x.treeCode} ${x.species} ${x.lot} ${x.permitId} ${x.surveyedBy}`.toLowerCase().includes(q)) &&
        (!status || x.status === status) &&
        (!lot || x.lot === lot) &&
        (!species || x.species === species) &&
        (!permit || x.permitId === permit) &&
        (!surveyor || x.surveyedBy === surveyor) &&
        (!checksFilter || (x.status === 'PENDING' && (checksFilter === 'PASS') === allPassed(checksOf(x)))),
    );
  }, [trees, search, status, lot, species, permit, surveyor, checksFilter, checksOf]);

  const activeCount = [status, lot, species, permit, surveyor, checksFilter].filter(Boolean).length;
  const filtered = activeCount > 0 || search.trim() !== '';
  function clearFilters() {
    setSearch('');
    setStatus('');
    setLot('');
    setSpecies('');
    setPermit('');
    setSurveyor('');
    setChecksFilter('');
  }

  const count = (st: ApprovalStatus) => trees.filter((x) => x.status === st).length;
  const pendingRows = rows.filter((x) => x.status === 'PENDING');
  const readyCount = trees.filter(ready).length;
  const openIndex = openId ? rows.findIndex((x) => x.id === openId) : -1;
  const openTree = openId ? trees.find((x) => x.id === openId) : undefined;

  function actionsFor(tree: Tree): RowMenuItem[] {
    const actions: RowMenuItem[] = [
      {
        label: tree.status === 'PENDING' && canApprove ? t('treeApprovalPage.review.reviewBtn') : t('common.view'),
        icon: 'eye',
        onSelect: () => setOpenId(tree.id),
      },
    ];
    if (canApprove && tree.status === 'PENDING') {
      if (ready(tree)) {
        actions.push({ label: t('common.approve'), icon: 'check', onSelect: () => ask('approve', tree) });
      }
      actions.push({ label: t('common.reject'), icon: 'blocked', danger: true, onSelect: () => ask('reject', tree) });
    }
    if (canApprove && (tree.status === 'APPROVED' || tree.status === 'REJECTED')) {
      actions.push({ label: t('treeApprovalPage.reopen'), icon: 'clock', onSelect: () => ask('reopen', tree) });
    }
    if (hasLocation(tree.latitude, tree.longitude)) {
      actions.push({
        label: t('map.directions'),
        icon: 'mapPin',
        onSelect: () => window.open(directionsUrl(tree.latitude, tree.longitude), '_blank', 'noopener,noreferrer'),
      });
    }
    return actions;
  }

  function ask(kind: Decision['kind'], tree: Tree) {
    setDecisionError('');
    setDecision({ kind, tree });
  }

  async function confirmDecision(reason: string) {
    if (!decision) return;
    const { kind, tree } = decision;
    try {
      if (kind !== 'approve' && !reasonOk(reason)) throw new ApprovalError('REASON');
      if (kind === 'approve') await approveTree(tree.id, me, reason);
      if (kind === 'reject') await rejectTree(tree.id, reason, me);
      if (kind === 'reopen') await reopenTree(tree.id, reason, me);
    } catch (e) {
      const code = e instanceof ApprovalError ? e.code : 'SAVE';
      setDecisionError(t(`treeApprovalPage.error.${code}`, { min: REASON_MIN }));
      throw e;
    }
    await reload();
    setMessage(t(`treeApprovalPage.done.${kind}`, { ref: tree.treeCode }));
    // Reviewing one by one: after a decision move to the next pending tree in the list.
    if (kind !== 'reopen' && openId === tree.id) {
      const next = pendingRows.find((x) => x.id !== tree.id && rows.indexOf(x) > rows.indexOf(tree));
      setOpenId(next?.id ?? null);
    }
  }

  function exportCsv() {
    const file = downloadCsv(
      'tree-approval',
      [
        t('treeApprovalPage.col.treeCode'),
        t('treeApprovalPage.col.species'),
        t('treeApprovalPage.col.lot'),
        t('treeApprovalPage.col.permit'),
        t('treeApprovalPage.review.girth'),
        t('treeApprovalPage.review.height'),
        t('treeApprovalPage.col.volume'),
        t('treeApprovalPage.col.surveyedBy'),
        t('treeApprovalPage.col.surveyedOn'),
        t('treeApprovalPage.col.status'),
        t('treeApprovalPage.col.checks'),
        t('treeApprovalPage.col.decidedBy'),
        t('treeApprovalPage.col.note'),
      ],
      rows.map((x) => {
        const last = x.history.at(-1);
        const failed = checksOf(x).filter((c) => !c.passed).length;
        return [
          x.treeCode,
          x.species,
          x.lot,
          x.permitId,
          x.girthCm,
          x.heightM,
          x.volumeM3,
          x.surveyedBy,
          x.surveyedAt.slice(0, 10),
          t(`treeApprovalPage.status.${x.status}`),
          x.status === 'PENDING' ? t('treeApprovalPage.checksFailed', { count: failed }) : '',
          last ? `${last.by} ${last.at.slice(0, 10)}` : '',
          last?.note ?? '',
        ];
      }),
    );
    setMessage(t('ui.downloaded', { file }));
  }

  function checksCell(tree: Tree) {
    if (tree.status !== 'PENDING') return <span className={styles.muted}>-</span>;
    const checks = checksOf(tree);
    const failed = checks.filter((c) => !c.passed).length;
    return failed === 0 ? (
      <Badge tone="ok">{t('treeApprovalPage.checksPassed', { count: checks.length })}</Badge>
    ) : (
      <Badge tone="warn">{t('treeApprovalPage.checksFailed', { count: failed })}</Badge>
    );
  }

  const firstPending = pendingRows[0];

  return (
    <PageBody>
      <PageHeader
        title={t('treeApprovalPage.title')}
        description={t('treeApprovalPage.description')}
        actions={
          canApprove &&
          firstPending && (
            <Button leftIcon={<Icon name="check" />} onClick={() => setOpenId(firstPending.id)}>
              {t('treeApprovalPage.startReview', { count: pendingRows.length })}
            </Button>
          )
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      {!canApprove && !loading && <Callout tone="info">{t('treeApprovalPage.readOnly')}</Callout>}

      <StatTiles
        label={t('treeApprovalPage.tilesLabel')}
        tiles={APPROVAL_STATUSES.map((st) => ({
          id: st,
          label: t(`treeApprovalPage.status.${st}`),
          value: count(st),
          icon: STATUS_ICON[st],
          tone: st === 'PENDING' && count(st) > 0 ? ('warn' as const) : st === 'APPROVED' ? ('ok' as const) : undefined,
          hint:
            st === 'PENDING'
              ? t('treeApprovalPage.tile.PENDING', { count: readyCount })
              : t(`treeApprovalPage.tile.${st}`),
          active: status === st,
          onClick: () => setStatus(status === st ? '' : st),
        }))}
      />

      <FilterBar
        search={{
          label: t('common.search'),
          value: search,
          onChange: setSearch,
          placeholder: t('treeApprovalPage.searchPlaceholder'),
        }}
        activeCount={activeCount}
        onClear={filtered ? clearFilters : undefined}
        summary={t('treeApprovalPage.showing', { count: rows.length, total: trees.length })}
        actions={
          <Button
            variant="secondary"
            leftIcon={<Icon name="download" />}
            onClick={exportCsv}
            disabled={rows.length === 0}
          >
            {t('ui.exportCsv')}
          </Button>
        }
      >
        <SelectField
          label={t('treeApprovalPage.col.status')}
          value={status}
          onChange={(e) => setStatus(e.target.value as ApprovalStatus | '')}
          placeholder={t('common.all')}
          options={APPROVAL_STATUSES.map((st) => ({ value: st, label: t(`treeApprovalPage.status.${st}`) }))}
        />
        <SelectField
          label={t('treeApprovalPage.col.checks')}
          value={checksFilter}
          onChange={(e) => setChecksFilter(e.target.value as ChecksFilter)}
          placeholder={t('common.all')}
          options={[
            { value: 'PASS', label: t('treeApprovalPage.filter.ready') },
            { value: 'FAIL', label: t('treeApprovalPage.filter.failing') },
          ]}
        />
        <SelectField
          label={t('treeApprovalPage.col.lot')}
          value={lot}
          onChange={(e) => setLot(e.target.value)}
          placeholder={t('common.all')}
          options={options.lots.map((v) => ({ value: v, label: v }))}
        />
        <SelectField
          label={t('treeApprovalPage.col.species')}
          value={species}
          onChange={(e) => setSpecies(e.target.value)}
          placeholder={t('common.all')}
          options={options.species.map((v) => ({ value: v, label: v }))}
        />
        <SelectField
          label={t('treeApprovalPage.col.permit')}
          value={permit}
          onChange={(e) => setPermit(e.target.value)}
          placeholder={t('common.all')}
          options={options.permits.map((v) => ({ value: v, label: v }))}
        />
        <SelectField
          label={t('treeApprovalPage.col.surveyedBy')}
          value={surveyor}
          onChange={(e) => setSurveyor(e.target.value)}
          placeholder={t('common.all')}
          options={options.surveyors.map((v) => ({ value: v, label: v }))}
        />
      </FilterBar>

      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {loading ? (
        <p className={styles.loading}>{t('common.loading')}</p>
      ) : (
        <DataTable
          caption={t('treeApprovalPage.title')}
          minWidth={960}
          empty={
            <EmptyState
              icon="tree"
              title={filtered ? t('ui.noMatch') : t('treeApprovalPage.empty')}
              text={filtered ? t('ui.noMatchHint') : t('treeApprovalPage.emptyHint')}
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
              <th scope="col">{t('treeApprovalPage.col.treeCode')}</th>
              <th scope="col">{t('treeApprovalPage.col.lot')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('treeApprovalPage.col.size')}
              </th>
              <th scope="col">{t('treeApprovalPage.col.surveyedBy')}</th>
              <th scope="col">{t('treeApprovalPage.col.checks')}</th>
              <th scope="col">{t('treeApprovalPage.col.status')}</th>
              <th scope="col" className={tableStyles.actions}>
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((tree) => (
              <tr key={tree.id} className={tree.isProtected ? tableStyles.rowCrit : undefined}>
                <td>
                  <button type="button" className={tableStyles.ref} onClick={() => setOpenId(tree.id)}>
                    {tree.treeCode}
                  </button>
                  <span className={tableStyles.sub}>{tree.species}</span>
                </td>
                <td>
                  {tree.lot}
                  <span className={[tableStyles.sub, tableStyles.mono].join(' ')}>{tree.permitId || '-'}</span>
                </td>
                <td className={tableStyles.num}>
                  {t('treeApprovalPage.sizeValue', { girth: tree.girthCm, height: tree.heightM })}
                  <span className={tableStyles.sub}>{m3(tree.volumeM3)}</span>
                </td>
                <td>
                  {tree.surveyedBy}
                  <span className={tableStyles.sub}>{formatDate(tree.surveyedAt, locale)}</span>
                </td>
                <td>{checksCell(tree)}</td>
                <td>
                  <Badge tone={STATUS_TONE[tree.status]}>{t(`treeApprovalPage.status.${tree.status}`)}</Badge>
                </td>
                <td className={tableStyles.actions}>
                  <RowMenu label={t('common.moreActions', { name: tree.treeCode })} items={actionsFor(tree)} />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      {openTree && (
        <TreeReviewDialog
          tree={openTree}
          checks={checksOf(openTree)}
          canDecide={canApprove}
          position={openIndex >= 0 ? { index: openIndex, total: rows.length } : undefined}
          onPrev={openIndex > 0 ? () => setOpenId(rows[openIndex - 1].id) : undefined}
          onNext={openIndex >= 0 && openIndex < rows.length - 1 ? () => setOpenId(rows[openIndex + 1].id) : undefined}
          onApprove={() => ask('approve', openTree)}
          onReject={() => ask('reject', openTree)}
          onReopen={() => ask('reopen', openTree)}
          onClose={() => setOpenId(null)}
          directions={
            hasLocation(openTree.latitude, openTree.longitude) ? (
              <DirectionsLink latitude={openTree.latitude} longitude={openTree.longitude} name={openTree.treeCode} />
            ) : undefined
          }
        />
      )}

      <ConfirmDialog
        open={decision !== null}
        onClose={() => setDecision(null)}
        onConfirm={confirmDecision}
        title={decision ? t(`treeApprovalPage.confirm.${decision.kind}Title`, { ref: decision.tree.treeCode }) : ''}
        description={
          decision
            ? t(`treeApprovalPage.confirm.${decision.kind}Text`, {
                volume: m3(decision.tree.volumeM3),
                permit: decision.tree.permitId,
              })
            : undefined
        }
        confirmLabel={
          decision?.kind === 'approve'
            ? t('common.approve')
            : decision?.kind === 'reject'
              ? t('common.reject')
              : t('treeApprovalPage.reopen')
        }
        tone={decision?.kind === 'reject' ? 'danger' : 'primary'}
        reason={
          decision?.kind === 'approve'
            ? { label: t('treeApprovalPage.field.note') }
            : {
                label: t('treeApprovalPage.field.reason'),
                required: true,
                hint: t('treeApprovalPage.field.reasonHint', { min: REASON_MIN }),
              }
        }
        errorText={decisionError || undefined}
      />
    </PageBody>
  );
}
