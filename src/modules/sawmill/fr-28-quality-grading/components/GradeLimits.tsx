'use client';

/** The approved limits of the chosen grade (S-22.4, master data), so the inspector grades against them. */
import { useEffect, useState } from 'react';

import {
  getGradeRules,
  LIMIT_FIELDS,
  limitText,
  ruleOf,
  type GradeRule,
} from '@/modules/audit-admin/fr-57-master-data';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type { SelectableGrade } from '../types';

import styles from '../styles/quality-grading.module.css';

export function GradeLimits({ grade }: { grade: SelectableGrade | null }) {
  const t = useT();
  const [rules, setRules] = useState<GradeRule[]>([]);

  useEffect(() => {
    let active = true;
    getGradeRules()
      .then((data) => {
        if (active) setRules(data.current.rules);
      })
      // The limits are a guide: grading still works without them.
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const rule = grade && grade !== 'REJECTED' ? ruleOf(rules, grade) : undefined;
  if (!rule) return null;

  return (
    <dl className={styles.gradeLimits} aria-label={t('qualityGrading.limits.title', { grade: rule.grade })}>
      {LIMIT_FIELDS.filter((f) => f !== 'priceFactor').map((f) => {
        const cell = limitText(rule, f);
        return (
          <div key={f}>
            <dt>{t(`masterData.grades.rules.col.${f}`)}</dt>
            <dd>{cell.key ? t(cell.key, { value: cell.value ?? '' }) : cell.value}</dd>
          </div>
        );
      })}
    </dl>
  );
}
