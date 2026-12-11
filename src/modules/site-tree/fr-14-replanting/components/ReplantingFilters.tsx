
'use client';

import type { FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './ReplantingFilters.module.css';

type FilterValues = {
  dateFrom: string;
  dateTo: string;
  site: string;
  species: string;
  status: string;
  recordId: string;
};

type ReplantingFiltersProps = {
  onSearch: (filters: FilterValues) => void;
};

export function ReplantingFilters({
  onSearch,
}: ReplantingFiltersProps) {
  const t = useT();

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const dateFrom = String(formData.get('dateFrom') ?? '');
    const dateTo = String(formData.get('dateTo') ?? '');

    if (dateFrom && dateTo && dateFrom > dateTo) {
      alert(t('replanting.filters.dateRangeError'));
      return;
    }

    onSearch({
      dateFrom,
      dateTo,
      site: String(formData.get('site') ?? ''),
      species: String(formData.get('species') ?? ''),
      status: String(formData.get('status') ?? ''),
      recordId: String(formData.get('recordId') ?? ''),
    });
  }

  return (
    <section
      className={styles.card}
      aria-label={t('replanting.filters.ariaLabel')}
    >
      <h2 className={styles.title}>
        {t('replanting.filters.title')}
      </h2>

      <form
        className={styles.form}
        onSubmit={handleSearch}
        onReset={() =>
          onSearch({
            dateFrom: '',
            dateTo: '',
            site: '',
            species: '',
            status: '',
            recordId: '',
          })
        }
      >
        <label className={styles.field}>
          {t('replanting.filters.dateFrom')}
          <input
            className={styles.input}
            type="date"
            name="dateFrom"
          />
        </label>

        <label className={styles.field}>
          {t('replanting.filters.dateTo')}
          <input
            className={styles.input}
            type="date"
            name="dateTo"
          />
        </label>

        <label className={styles.field}>
          {t('replanting.filters.site')}
          <select
            className={styles.input}
            name="site"
            defaultValue=""
          >
            <option value="">
              {t('replanting.filters.allSites')}
            </option>
            <option value="Site A">Site A</option>
            <option value="Site B">Site B</option>
            <option value="Site C">Site C</option>
          </select>
        </label>

        <label className={styles.field}>
          {t('replanting.filters.species')}
          <select
            className={styles.input}
            name="species"
            defaultValue=""
          >
            <option value="">
              {t('replanting.filters.allSpecies')}
            </option>
            <option value="Teak">Teak</option>
            <option value="Mahogany">Mahogany</option>
            <option value="Pine">Pine</option>
          </select>
        </label>

        <label className={styles.field}>
          {t('replanting.filters.status')}
          <select
            className={styles.input}
            name="status"
            defaultValue=""
          >
            <option value="">
              {t('replanting.filters.allStatuses')}
            </option>
            <option value="Completed">
              {t('replanting.filters.completed')}
            </option>
            <option value="In Progress">
              {t('replanting.filters.inProgress')}
            </option>
            <option value="Pending">
              {t('replanting.filters.pending')}
            </option>
          </select>
        </label>

        <label className={styles.field}>
          {t('replanting.filters.recordId')}
          <input
            className={styles.input}
            type="search"
            name="recordId"
            placeholder={t('replanting.filters.recordIdPlaceholder')}
          />
        </label>

        <div className={styles.actions}>
          <Button type="submit" variant="secondary">
            {t('replanting.filters.search')}
          </Button>

          <Button type="reset" variant="secondary">
            {t('replanting.filters.reset')}
          </Button>
        </div>
      </form>
    </section>
  );
}
