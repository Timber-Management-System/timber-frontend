'use client';

import { useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import styles from './AddSpeciesDialog.module.css';

interface AddSpeciesDialogProps {
  error: string | null;
  onSubmit: (name: string, reason: string) => void;
  onClose: () => void;
}

export function AddSpeciesDialog({
  error,
  onSubmit,
  onClose,
}: AddSpeciesDialogProps) {
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');

  return (
    <div className={styles.overlay}>
      <div className={styles.dialog} role="dialog" aria-modal="true">
        <div className={styles.header}>
          <h3 className={styles.title}>Add protected species</h3>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {error && <div className={styles.error}>{error}</div>}

        <label className={styles.label} htmlFor="species-name">
          Species name
        </label>
        <input
          id="species-name"
          className={styles.input}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <label className={styles.label} htmlFor="species-reason">
          Reason
        </label>
        <textarea
          id="species-reason"
          className={styles.textarea}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />

        <div className={styles.footer}>
          <Button size="sm" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={() => onSubmit(name, reason)}>
            Add
          </Button>
        </div>
      </div>
    </div>
  );
}