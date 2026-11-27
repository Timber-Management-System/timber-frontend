'use client';

import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { parseAuditParams } from '../schemas/auditLogParams';
import { AUDIT_ACTIONS, type AuditFilters } from '../types/auditLog';
import { ACTION_BADGE } from './ActionBadge';
import styles from './AuditFilterBar.module.css';

const ICONS = { search: 'search', filters: 'sliders' } as const satisfies Record<string, IconName>;

// TODO: confirm the module list with the backend team.
const MODULES = ['Felling', 'Inventory', 'Permits', 'Production', 'Sales', 'System', 'Users'];

const ACTION_TABS = [
  { value: '', label: 'All' },
  ...AUDIT_ACTIONS.map((action) => ({ value: action as string, label: ACTION_BADGE[action].label })),
];

const countPanelFilters = (filters: AuditFilters) =>
  [filters.dateFrom || filters.dateTo, filters.module, filters.user, filters.recordId].filter(Boolean).length;

interface AuditFilterBarProps {
  filters: AuditFilters;
  onApply: (filters: AuditFilters) => void;
  onClear: () => void;
}

export function AuditFilterBar({ filters, onApply, onClear }: AuditFilterBarProps) {
  const panelCount = countPanelFilters(filters);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(panelCount > 0);
  const panelId = useId();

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
      <div className={styles.top}>
        <label className={styles.search}>
          <span className={styles.srOnly}>Search user, record ID or summary</span>
          <span className={styles.searchIcon} aria-hidden="true">
            <Icon name={ICONS.search} size={18} />
          </span>
          <input
            className={styles.searchInput}
            type="search"
            name="q"
            placeholder="Search user, record ID or summary…"
            defaultValue={filters.q}
            autoComplete="off"
          />
        </label>

        <fieldset className={styles.tabs}>
          <legend className={styles.srOnly}>Action</legend>
          {ACTION_TABS.map((tab) => (
            <label key={tab.value} className={styles.tab}>
              <input
                className={styles.tabInput}
                type="radio"
                name="action"
                value={tab.value}
                defaultChecked={(filters.action ?? '') === tab.value}
                onChange={(event) => event.currentTarget.form?.requestSubmit()}
              />
              <span className={styles.tabLabel}>{tab.label}</span>
            </label>
          ))}
        </fieldset>

        <Button
          variant="secondary"
          leftIcon={<Icon name={ICONS.filters} size={16} />}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen((open) => !open)}
        >
          Filters
          {panelCount > 0 && <span className={styles.badge}>{panelCount}</span>}
        </Button>
      </div>

      {/* "hidden" */}
      <div id={panelId} className={styles.panel} hidden={!isOpen}>
        <div className={styles.fields}>
          <label className={styles.field}>
            <span className={styles.label}>From</span>
            <input className={styles.input} type="date" name="dateFrom" defaultValue={filters.dateFrom} />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>To</span>
            <input className={styles.input} type="date" name="dateTo" defaultValue={filters.dateTo} />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Module</span>
            <select className={styles.input} name="module" defaultValue={filters.module ?? ''}>
              <option value="">All modules</option>
              {MODULES.map((module) => (
                <option key={module} value={module}>
                  {module}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.field}>
            <span className={styles.label}>User</span>
            <input
              className={styles.input}
              type="text"
              name="user"
              placeholder="Any user"
              defaultValue={filters.user}
              autoComplete="off"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Record ID</span>
            <input
              className={`${styles.input} tabular-id`}
              type="text"
              name="recordId"
              placeholder="e.g. PER-010"
              defaultValue={filters.recordId}
              autoComplete="off"
            />
          </label>
        </div>

        <div className={styles.actions}>
          <Button variant="secondary" className={styles.reset} onClick={handleClear}>
            Reset
          </Button>
          <Button type="submit">Apply</Button>
        </div>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}