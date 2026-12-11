
'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './ReplantingRecordsList.module.css';
import { ReplantingFilters } from './ReplantingFilters';
import { ReplantingRecordsTable } from './ReplantingRecordsTable';
import { ReplantingFormDialog } from './ReplantingFormDialog';
import { ReplantingRecordDetails } from './ReplantingRecordDetails';

import { useReplantingRecords } from '../hooks/useReplantingRecords';
import type { ReplantingRecord } from '../types/replanting.types';

type PopupState =
  | { type: 'add' }
  | { type: 'view'; record: ReplantingRecord }
  | { type: 'edit'; record: ReplantingRecord }
  | null;

export function ReplantingRecordsList() {
  const { items, loading, error, upsertRecord } = useReplantingRecords();
  const t = useT();

  const [popup, setPopup] = useState<PopupState>(null);

  const [filters, setFilters] = useState({
    dateFrom: '',
    dateTo: '',
    site: '',
    species: '',
    status: '',
    recordId: '',
  });

  const filteredRecords = items.filter((record) => {
    return (
      (!filters.dateFrom || record.plantingDate >= filters.dateFrom) &&
      (!filters.dateTo || record.plantingDate <= filters.dateTo) &&
      (!filters.site || record.site === filters.site) &&
      (!filters.species || record.species === filters.species) &&
      (!filters.status || record.status === filters.status) &&
      (!filters.recordId ||
        record.id.toLowerCase().includes(filters.recordId.trim().toLowerCase()))
    );
  });

  function handleSaved(record: ReplantingRecord) {
    upsertRecord(record);
    setPopup(null);
  }

  return (
    <section className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>
            {t('replanting.form.eyebrow')}
          </h1>

          <p className={styles.description}>
            {t('replanting.page.description')}
          </p>
        </div>

        <Button type="button" onClick={() => setPopup({ type: 'add' })}>
          {t('replanting.form.addTitle')}
        </Button>
      </header>

      <ReplantingFilters onSearch={setFilters} />

      {loading && (
        <p>{t('replanting.page.loading')}</p>
      )}

      {Boolean(error) && (
        <p role="alert">{t('replanting.page.loadError')}</p>
      )}

      {!loading && !error && (
        <ReplantingRecordsTable
          records={filteredRecords}
          onView={(record) => setPopup({ type: 'view', record })}
          onEdit={(record) => setPopup({ type: 'edit', record })}
        />
      )}

      {popup?.type === 'add' && (
        <ReplantingFormDialog
          onClose={() => setPopup(null)}
          onSaved={handleSaved}
        />
      )}

      {popup?.type === 'edit' && (
        <ReplantingFormDialog
          item={popup.record}
          onClose={() => setPopup(null)}
          onSaved={handleSaved}
        />
      )}

      {popup?.type === 'view' && (
        <ReplantingRecordDetails
          record={popup.record}
          onClose={() => setPopup(null)}
          onEdit={(record) => setPopup({ type: 'edit', record })}
        />
      )}
    </section>
  );
}
