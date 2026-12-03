'use client';

import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useTrees } from '../hooks/useTrees';
import type { TreeFilters } from '../types/tree';

import styles from './ApprovalTable.module.css';
import { treeStatusKey, treeTone } from './status';
import { TreeReviewPanel } from './TreeReviewPanel';

const AREA: Area = 'trees-felling';

const EMPTY_FILTERS: TreeFilters = { lot: '', species: '', status: '', treeCode: '' };

// TEMPORARY lists for the filters. Replace with API data later.
const LOTS = ['Lot A-3', 'Lot B-1', 'Lot B-2', 'Lot C-1'];
const SPECIES = ['Teak', 'Mahogany', 'Ebony', 'Jak'];
const STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'PROTECTED'];

export function ApprovalTable() {
  const t = useT();
  const [form, setForm] = useState<TreeFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<TreeFilters>(EMPTY_FILTERS);
  const { trees, loading, error, approve, reject } = useTrees(applied);
  const canApprove = usePermission(AREA, 'A');
  const [reviewId, setReviewId] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  const reviewIndex = trees.findIndex((tree) => tree.id === reviewId);
  const reviewTree = reviewIndex >= 0 ? trees[reviewIndex] : null;

  const openReview = (id: number) => {
    setMessage('');
    setReviewId(id);
  };

  const setField = (field: keyof TreeFilters) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  function resetFilters() {
    setForm(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
  }

  async function handleApprove(id: number, code: string) {
    if (await approve(id)) {
      setMessage(t('treeApprovalPage.approvedMsg', { ref: code }));
      setReviewId(null);
    }
  }

  async function handleReject(id: number, code: string, reason: string) {
    if (await reject(id, reason)) {
      setMessage(t('treeApprovalPage.rejectedMsg', { ref: code }));
      setReviewId(null);
    }
  }

  const lotOptions = [
    { value: '', label: t('treeApprovalPage.filter.allLots') },
    ...LOTS.map((v) => ({ value: v, label: v })),
  ];
  const speciesOptions = [
    { value: '', label: t('treeApprovalPage.filter.allSpecies') },
    ...SPECIES.map((v) => ({ value: v, label: v })),
  ];
  const statusOptions = [
    { value: '', label: t('treeApprovalPage.filter.allStatuses') },
    ...STATUSES.map((v) => ({ value: v, label: t(`treeApprovalPage.status.${v.toLowerCase()}`) })),
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('dashboard.home'), href: '/dashboard' },
          { label: t('treeApprovalPage.title') },
        ]}
        title={t('treeApprovalPage.title')}
        description={t('treeApprovalPage.description')}
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <div className={styles.filters}>
        <div className={styles.filterGrid}>
          <SelectField
            label={t('treeApprovalPage.filter.lot')}
            options={lotOptions}
            value={form.lot}
            onChange={setField('lot')}
          />
          <SelectField
            label={t('treeApprovalPage.filter.species')}
            options={speciesOptions}
            value={form.species}
            onChange={setField('species')}
          />
          <SelectField
            label={t('treeApprovalPage.filter.status')}
            options={statusOptions}
            value={form.status}
            onChange={setField('status')}
          />
          <TextField
            label={t('treeApprovalPage.filter.treeCode')}
            value={form.treeCode}
            onChange={setField('treeCode')}
          />
        </div>
        <div className={styles.filterButtons}>
          <Button size="sm" onClick={() => setApplied(form)}>
            {t('treeApprovalPage.filter.search')}
          </Button>
          <Button size="sm" variant="secondary" onClick={resetFilters}>
            {t('treeApprovalPage.filter.reset')}
          </Button>
        </div>
      </div>

      <div className={styles.card}>
        {loading && <p className={styles.muted}>{t('common.loading')}</p>}
        {!loading && trees.length === 0 && (
          <p className={styles.muted}>{t('common.noRecords')}</p>
        )}
        {!loading && trees.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t('treeApprovalPage.col.treeCode')}</th>
                  <th scope="col">{t('treeApprovalPage.col.species')}</th>
                  <th scope="col">{t('treeApprovalPage.col.lot')}</th>
                  <th scope="col" className={styles.num}>
                    {t('treeApprovalPage.col.girth')}
                  </th>
                  <th scope="col" className={styles.num}>
                    {t('treeApprovalPage.col.volume')}
                  </th>
                  <th scope="col">{t('treeApprovalPage.col.status')}</th>
                  <th scope="col">{t('treeApprovalPage.col.surveyedBy')}</th>
                  <th scope="col">{t('treeApprovalPage.col.details')}</th>
                </tr>
              </thead>
              <tbody>
                {trees.map((tree) => (
                  <tr key={tree.id}>
                    <td>{tree.treeCode}</td>
                    <td>{tree.species}</td>
                    <td>{tree.lot}</td>
                    <td className={styles.num}>{tree.girthCm}</td>
                    <td className={styles.num}>{tree.volumeM3}</td>
                    <td>
                      <Badge tone={treeTone(tree)}>{t(treeStatusKey(tree))}</Badge>
                    </td>
                    <td>{tree.surveyedBy}</td>
                    <td>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openReview(tree.id)}
                      >
                        {tree.status === 'PENDING'
                          ? t('treeApprovalPage.review.reviewBtn')
                          : t('common.view')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {reviewTree && (
        <TreeReviewPanel
          key={reviewTree.id}
          tree={reviewTree}
          canDecide={canApprove && reviewTree.status === 'PENDING'}
          error={error}
          hasPrev={reviewIndex > 0}
          hasNext={reviewIndex < trees.length - 1}
          onPrev={() => setReviewId(trees[reviewIndex - 1].id)}
          onNext={() => setReviewId(trees[reviewIndex + 1].id)}
          onApprove={() => handleApprove(reviewTree.id, reviewTree.treeCode)}
          onReject={(reason) => handleReject(reviewTree.id, reviewTree.treeCode, reason)}
          onClose={() => setReviewId(null)}
        />
      )}
    </div>
  );
}