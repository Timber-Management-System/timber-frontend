'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { parseAuditParams } from '../schemas/auditLogParams';
import { AUDIT_ACTIONS, type AuditFilters } from '../types/auditLog';
import { ACTION_BADGE } from './ActionBadge';
import styles from './AuditFilterBar.module.css';

// TODO: confirm the module list with the backend team.
const MODULES = ['Felling', 'Inventory', 'Permits', 'Production', 'Sales', 'System', 'Users'];

interface AuditFilterBarProps {
  filters: AuditFilters;
  onApply: (filters: AuditFilters) => void;
  onClear: () => void;
}

export function AuditFilterBar({ filters, onApply, onClear }: AuditFilterBarProps) {
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === 'string') params.set(key, value);
    }

    const next = parseAuditParams(params).filters;

    if (next.dateFrom && next.dateTo && next.dateFrom > next.dateTo) {
      setError('The “From” date must be on or before the “To” date.');
      return;
    }

    setError(null);
    onApply(next);
  };

  const handleClear = () => {
    setError(null);
    onClear();
  };

  return (
    <form key={JSON.stringify(filters)} className={styles.bar} onSubmit={handleSubmit}>
      <div className={styles.fields}>
        <label className={styles.field}>
          <span>From</span>
          <input className={styles.control} type="date" name="dateFrom" defaultValue={filters.dateFrom} />
        </label>

        <label className={styles.field}>
          <span>To</span>
          <input className={styles.control} type="date" name="dateTo" defaultValue={filters.dateTo} />
        </label>

        <label className={styles.field}>
          <span>User</span>
          <input className={styles.control} type="text" name="user" defaultValue={filters.user} autoComplete="off" />
        </label>

        <label className={styles.field}>
          <span>Module</span>
          <select className={styles.control} name="module" defaultValue={filters.module ?? ''}>
            <option value="">All modules</option>
            {MODULES.map((module) => (
              <option key={module} value={module}>
                {module}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          <span>Action</span>
          <select className={styles.control} name="action" defaultValue={filters.action ?? ''}>
            <option value="">All actions</option>
            {AUDIT_ACTIONS.map((action) => (
              <option key={action} value={action}>
                {ACTION_BADGE[action].label}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          <span>Record ID</span>
          <input
            className={`${styles.control} tabular-id`}
            type="text"
            name="recordId"
            placeholder="e.g. PER-010"
            defaultValue={filters.recordId}
            autoComplete="off"
          />
        </label>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.actions}>
        <Button type="submit">Search</Button>
        <Button variant="secondary" onClick={handleClear}>
          Reset
        </Button>
      </div>
    </form>
  );
}