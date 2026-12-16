'use client';

import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language';
import { parseAuditParams } from '../schemas/auditLogParams';
import { AUDIT_ACTIONS, type AuditFilters } from '../types/auditLog';
import styles from './AuditFilterBar.module.css';

const ICONS = { search: 'search', filters: 'sliders' } as const satisfies Record<string, IconName>;

// The backend's module for each database schema (timber-backend admin/fr03_audit_log README).
const MODULES = [
  'Felling',
  'Finance',
  'Inventory',
  'Permits',
  'Procurement',
  'Production',
  'Reports',
  'Sales',
  'System',
  'Transport',
  'Users',
];

// The tab labels come from i18n: auditLog.filters.all and auditLog.actions.<ACTION>.
const ACTION_TABS: string[] = ['', ...AUDIT_ACTIONS];

const countPanelFilters = (filters: AuditFilters) =>
  [filters.dateFrom || filters.dateTo, filters.module, filters.user, filters.recordId].filter(Boolean).length;

interface AuditFilterBarProps {
  filters: AuditFilters;
  onApply: (filters: AuditFilters) => void;
  onClear: () => void;
}

export function AuditFilterBar({ filters, onApply, onClear }: AuditFilterBarProps) {
  const t = useT();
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
      setError(t('auditLog.filters.dateError'));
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
          <span className={styles.srOnly}>{t('auditLog.filters.searchLabel')}</span>
          <span className={styles.searchIcon} aria-hidden="true">
            <Icon name={ICONS.search} size={18} />
          </span>
          <input
            className={styles.searchInput}
            type="search"
            name="q"
            placeholder={t('auditLog.filters.searchPlaceholder')}
            defaultValue={filters.q}
            autoComplete="off"
          />
        </label>

        <fieldset className={styles.tabs}>
          <legend className={styles.srOnly}>{t('auditLog.table.col.action')}</legend>
          {ACTION_TABS.map((value) => (
            <label key={value} className={styles.tab}>
              <input
                className={styles.tabInput}
                type="radio"
                name="action"
                value={value}
                defaultChecked={(filters.action ?? '') === value}
                onChange={(event) => event.currentTarget.form?.requestSubmit()}
              />
              <span className={styles.tabLabel}>{value ? t(`auditLog.actions.${value}`) : t('common.all')}</span>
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
          {t('auditLog.filters.title')}
          {panelCount > 0 && <span className={styles.badge}>{panelCount}</span>}
        </Button>
      </div>

      {/* "hidden" */}
      <div id={panelId} className={styles.panel} hidden={!isOpen}>
        <div className={styles.fields}>
          <label className={styles.field}>
            <span className={styles.label}>{t('auditLog.filters.from')}</span>
            <input className={styles.input} type="date" name="dateFrom" defaultValue={filters.dateFrom} />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>{t('auditLog.filters.to')}</span>
            <input className={styles.input} type="date" name="dateTo" defaultValue={filters.dateTo} />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>{t('auditLog.table.col.module')}</span>
            <select className={styles.input} name="module" defaultValue={filters.module ?? ''}>
              <option value="">{t('auditLog.filters.allModules')}</option>
              {MODULES.map((module) => (
                <option key={module} value={module}>
                  {t(`auditLog.modules.${module}`)}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.field}>
            <span className={styles.label}>{t('auditLog.table.col.user')}</span>
            <input
              className={styles.input}
              type="text"
              name="user"
              placeholder={t('auditLog.filters.anyUser')}
              defaultValue={filters.user}
              autoComplete="off"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>{t('auditLog.filters.recordId')}</span>
            <input
              className={`${styles.input} tabular-id`}
              type="text"
              name="recordId"
              placeholder={t('auditLog.filters.recordPlaceholder')}
              defaultValue={filters.recordId}
              autoComplete="off"
            />
          </label>
        </div>

        <div className={styles.actions}>
          <Button variant="secondary" className={styles.reset} onClick={handleClear}>
            {t('auditLog.filters.reset')}
          </Button>
          <Button type="submit">{t('common.apply')}</Button>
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
