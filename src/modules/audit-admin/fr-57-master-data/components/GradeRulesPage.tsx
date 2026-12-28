'use client';

/**
 * S-22.4 Grade rules for sawn timber. New limits wait for a second person (BR-07);
 * inspectors see the approved ones on the grading screen (FR-28).
 */
import { useCallback, useEffect, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { changedFields, LIMIT_FIELDS, limitText, type LimitField } from '../api/grade-rules-format';
import {
  approveGradeRules,
  getGradeRules,
  gradeFailure,
  listGrades,
  rejectGradeRules,
  submitGradeRules,
} from '../api/grades.api';
import { ROT_LIMITS, type Grade, type GradeRule, type GradeRules } from '../types/grades.types';

import styles from './MasterList.module.css';

/** Text of the inputs while editing: blank means "any". */
type Draft = Record<string, Record<LimitField, string>>;

const RANGE: Record<Exclude<LimitField, 'rotInsect'>, [number, number]> = {
  maxKnotsPerM: [0, 1000],
  maxKnotSizeMm: [0, 1000],
  maxSplitMm: [0, 10000],
  maxWanePct: [0, 100],
  maxMoisturePct: [1, 100],
  priceFactor: [0.01, 9.99],
};

function toDraft(grades: Grade[], rules: GradeRule[]): Draft {
  return Object.fromEntries(
    grades.map((g) => {
      const rule = rules.find((r) => r.grade === g.code);
      const cells = LIMIT_FIELDS.map((f) => [f, String(rule?.[f] ?? (f === 'rotInsect' ? 'ANY' : ''))]);
      return [g.code, Object.fromEntries(cells)];
    }),
  ) as Draft;
}

/** The typed limits as rules, or the grade and field that is not a valid number. */
function toRules(draft: Draft): { rules: GradeRule[] } | { grade: string; field: LimitField } {
  const rules: GradeRule[] = [];
  for (const [grade, cells] of Object.entries(draft)) {
    const rule: GradeRule = { grade, rotInsect: cells.rotInsect as GradeRule['rotInsect'] };
    for (const field of LIMIT_FIELDS) {
      if (field === 'rotInsect' || cells[field].trim() === '') continue;
      const value = Number(cells[field]);
      const [min, max] = RANGE[field];
      const whole = field === 'priceFactor' || Number.isInteger(value);
      if (!Number.isFinite(value) || !whole || value < min || value > max) return { grade, field };
      rule[field] = value;
    }
    rules.push(rule);
  }
  return { rules };
}

export function GradeRulesPage() {
  const t = useT();
  const canRead = usePermission('users-settings', 'R');
  const canUpdate = usePermission('users-settings', 'U');
  const canApprove = usePermission('users-settings', 'A');
  const [grades, setGrades] = useState<Grade[] | null>(null);
  const [data, setData] = useState<GradeRules | null>(null);
  const [error, setError] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [popup, setPopup] = useState<'approve' | 'reject' | null>(null);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([listGrades(), getGradeRules()])
        .then(([list, rules]) => {
          setGrades(list.filter((g) => g.active && g.appliesTo === 'SAWN_TIMBER'));
          setData(rules);
          setError(false);
        })
        .catch(() => setError(true)),
    [],
  );
  useEffect(() => {
    if (canRead) void load();
  }, [canRead, load]);

  const rows = grades ?? [];
  const current = data?.current.rules ?? [];
  const pending = data?.pending;
  const header = (f: LimitField) => t(`masterData.grades.rules.col.${f}`);
  const text = (rule: GradeRule | undefined, f: LimitField) => {
    const cell = limitText(rule, f);
    return cell.key ? t(cell.key, { value: cell.value ?? '' }) : (cell.value ?? '-');
  };

  const submit = async () => {
    if (!draft) return;
    setFailure('');
    const result = toRules(draft);
    if (!('rules' in result)) {
      setFailure(t('masterData.grades.rules.invalid', { grade: result.grade, field: header(result.field) }));
      return;
    }
    setSaving(true);
    try {
      await submitGradeRules(result.rules);
      setDraft(null);
      setMessage(t('masterData.grades.rules.submitted'));
      await load();
    } catch (err) {
      setFailure(t(`masterData.grades.errors.${gradeFailure(err)}`));
    } finally {
      setSaving(false);
    }
  };
  const decide = async (action: () => Promise<void>, done: string) => {
    try {
      await action();
    } catch (err) {
      setFailure(t(`masterData.grades.errors.${gradeFailure(err)}`));
      throw err;
    }
    setMessage(done);
    void load();
  };
  const cell = (grade: string, f: LimitField) => {
    const label = `${header(f)} – ${grade}`;
    const value = draft?.[grade]?.[f] ?? '';
    const set = (next: string) => setDraft((d) => d && { ...d, [grade]: { ...d[grade], [f]: next } });
    if (f === 'rotInsect') {
      return (
        <select className={styles.cellInput} aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
          {ROT_LIMITS.map((v) => (
            <option key={v} value={v}>
              {t(`masterData.grades.rot.${v}`)}
            </option>
          ))}
        </select>
      );
    }
    return (
      <input
        className={styles.cellInput}
        type="number"
        inputMode="decimal"
        min={RANGE[f][0]}
        max={RANGE[f][1]}
        step={f === 'priceFactor' ? '0.01' : '1'}
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    );
  };
  const table = (caption: string, rules: GradeRule[], proposed: boolean) => (
    <DataTable
      caption={caption}
      minWidth={900}
      empty={
        <EmptyState icon="clipboard" title={grades === null ? t('common.loading') : t('masterData.grades.empty')} />
      }
    >
      <thead>
        <tr>
          <th scope="col">{t('masterData.grades.col.grade')}</th>
          {LIMIT_FIELDS.map((f) => (
            <th key={f} scope="col">
              {header(f)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((g) => {
          const rule = rules.find((r) => r.grade === g.code);
          const changed =
            proposed && rule
              ? changedFields(
                  current.find((r) => r.grade === g.code),
                  rule,
                )
              : [];
          return (
            <tr key={g.code}>
              <th scope="row" className={tableStyles.mono}>
                {g.code === 'R' ? g.name : g.code}
              </th>
              {LIMIT_FIELDS.map((f) => (
                <td key={f} className={changed.includes(f) ? styles.changed : undefined}>
                  {draft && !proposed ? cell(g.code, f) : text(rule, f)}
                  {changed.includes(f) && <span className="sr-only"> ({t('masterData.grades.rules.changed')})</span>}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </DataTable>
  );

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.grades.title'), href: '/audit-admin/master-data/grades' },
          { label: t('masterData.grades.rules.crumb') },
        ]}
        title={t('masterData.grades.rules.title')}
        actions={
          canUpdate &&
          data &&
          !pending &&
          (draft ? (
            <>
              <Button variant="secondary" onClick={() => setDraft(null)} disabled={saving}>
                {t('common.cancel')}
              </Button>
              <Button onClick={submit} loading={saving}>
                {t('masterData.grades.rules.submit')}
              </Button>
            </>
          ) : (
            <Button
              onClick={() => {
                setMessage('');
                setFailure('');
                setDraft(toDraft(rows, current));
              }}
              disabled={rows.length === 0}
            >
              {t('masterData.grades.rules.edit')}
            </Button>
          ))
        }
      />
      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
        {failure && !popup && <Callout tone="crit">{failure}</Callout>}
      </div>

      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {!error && (
        <>
          {draft && <p className={styles.hint}>{t('masterData.grades.rules.editHint')}</p>}
          {table(t('masterData.grades.rules.title'), current, false)}
          <p className={styles.hint}>{t('masterData.grades.rules.inspectors')}</p>
        </>
      )}

      {pending && (
        <section className={styles.pending} aria-labelledby="pending-rules">
          <h2 id="pending-rules">{t('masterData.grades.rules.pendingTitle')}</h2>
          <p className={styles.hint}>
            {t('masterData.grades.rules.pendingBy', { name: pending.submittedBy || '-' })}
            {pending.mine && ` ${t('masterData.grades.rules.pendingMine')}`}
          </p>
          {table(t('masterData.grades.rules.pendingTitle'), pending.rules, true)}
          {canApprove && (
            <div className={styles.decide}>
              {!pending.mine && (
                <Button onClick={() => setPopup('approve')}>{t('masterData.grades.rules.approve')}</Button>
              )}
              <Button variant="secondary" onClick={() => setPopup('reject')}>
                {t(pending.mine ? 'masterData.grades.rules.withdraw' : 'masterData.grades.rules.reject')}
              </Button>
            </div>
          )}
        </section>
      )}

      {popup === 'approve' && pending && (
        <ConfirmDialog
          open
          onClose={() => {
            setPopup(null);
            setFailure('');
          }}
          title={t('masterData.grades.rules.approveTitle')}
          description={t('masterData.grades.rules.approveText')}
          confirmLabel={t('masterData.grades.rules.approve')}
          errorText={failure || undefined}
          onConfirm={() => decide(() => approveGradeRules(pending.id), t('masterData.grades.rules.approved'))}
        />
      )}
      {popup === 'reject' && pending && (
        <ConfirmDialog
          open
          onClose={() => {
            setPopup(null);
            setFailure('');
          }}
          title={t('masterData.grades.rules.rejectTitle')}
          confirmLabel={t(pending.mine ? 'masterData.grades.rules.withdraw' : 'masterData.grades.rules.reject')}
          tone="danger"
          reason={{ label: t('masterData.grades.rules.reason'), required: true }}
          errorText={failure || undefined}
          onConfirm={(reason) =>
            decide(() => rejectGradeRules(pending.id, reason), t('masterData.grades.rules.rejected'))
          }
        />
      )}
    </div>
  );
}
