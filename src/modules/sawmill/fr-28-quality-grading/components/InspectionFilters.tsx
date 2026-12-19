import type { FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type { InspectionFilters as Filters } from '../types';
import { GRADE_FILTER_OPTIONS, STATUS_FILTER_OPTIONS } from '../utils/inspection-options';
import { Glyph } from './InspectionIcons';

import styles from '../styles/quality-grading.module.css';

interface InspectionFiltersProps {
  values: Filters;
  speciesOptions: string[];
  onChange: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  onApply: () => void;
  onReset: () => void;
}

/** Search + filters. Values are applied when "Apply Filters" is clicked (or Enter is pressed). */
export function InspectionFilters({ values, speciesOptions, onChange, onApply, onReset }: InspectionFiltersProps) {
  const t = useT();
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply();
  }

  return (
    <form className={styles.filters} onSubmit={handleSubmit} aria-label={t('qualityGrading.filters.aria')}>
      <div className={styles.filtersHead}>
        <h2 className={styles.filtersTitle}>
          <Glyph name="filter" size={15} />
          {t('qualityGrading.filters.title')}
        </h2>
        <p className={styles.filtersHint}>{t('qualityGrading.filters.hint')}</p>
      </div>

      <div className={styles.filtersGrid}>
        <div className={`${styles.field} ${styles.filterSearch}`}>
          <label htmlFor="qi-search" className={styles.label}>
            {t('qualityGrading.filters.search')}
          </label>
          <div className={styles.searchWrap}>
            <Icon name="search" size={16} className={styles.searchIcon} />
            <input
              id="qi-search"
              type="search"
              className={`${styles.control} ${styles.searchInput}`}
              placeholder={t('qualityGrading.filters.searchPlaceholder')}
              value={values.search}
              onChange={(event) => onChange('search', event.target.value)}
              autoComplete="off"
            />
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="qi-species" className={styles.label}>
            {t('qualityGrading.filters.species')}
          </label>
          <select
            id="qi-species"
            className={styles.control}
            value={values.species}
            onChange={(event) => onChange('species', event.target.value)}
          >
            <option value="ALL">{t('qualityGrading.filters.allSpecies')}</option>
            {speciesOptions.map((species) => (
              <option key={species} value={species}>
                {species}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="qi-grade" className={styles.label}>
            {t('qualityGrading.filters.grade')}
          </label>
          <select
            id="qi-grade"
            className={styles.control}
            value={values.grade}
            onChange={(event) => onChange('grade', event.target.value as Filters['grade'])}
          >
            {GRADE_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.value === 'ALL' ? t('qualityGrading.filters.allGrades') : t(`qualityGrading.grade.${option.value}`)}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="qi-status" className={styles.label}>
            {t('qualityGrading.filters.status')}
          </label>
          <select
            id="qi-status"
            className={styles.control}
            value={values.status}
            onChange={(event) => onChange('status', event.target.value as Filters['status'])}
          >
            {STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.value === 'ALL' ? t('qualityGrading.filters.allStatuses') : t(`qualityGrading.status.${option.value}`)}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="qi-date" className={styles.label}>
            {t('qualityGrading.filters.date')}
          </label>
          <input
            id="qi-date"
            type="date"
            className={styles.control}
            value={values.date}
            onChange={(event) => onChange('date', event.target.value)}
          />
        </div>

        <div className={styles.filterActions}>
          <Button type="submit">{t('qualityGrading.filters.apply')}</Button>
          <Button type="button" variant="secondary" onClick={onReset}>
            {t('qualityGrading.filters.reset')}
          </Button>
        </div>
      </div>
    </form>
  );
}
