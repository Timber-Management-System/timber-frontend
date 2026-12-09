'use client';

/** FR-27 · The machine list with this month's hours. */
import { Badge } from '@/shared/components/ui/Badge';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { Machine } from '../types';
import { formatHours } from '../utils/hours';

import styles from './machines.module.css';

export function MachinesTab({ machines }: { machines: Machine[] }) {
  const t = useT();
  return (
    <>
      <DataTable
        caption={t('machines.tab.machines')}
        minWidth={560}
        pageSize={false}
        empty={<EmptyState icon="box" title={t('machines.noMachines')} />}
      >
        <thead>
          <tr>
            <th scope="col">{t('machines.col.machine')}</th>
            <th scope="col">{t('machines.col.type')}</th>
            <th scope="col">{t('machines.col.status')}</th>
            <th scope="col" className={tableStyles.num}>
              {t('machines.col.hoursMonth')}
            </th>
          </tr>
        </thead>
        <tbody>
          {machines.map((m) => (
            <tr key={m.id}>
              <td>
                <span className={tableStyles.strong}>{m.name}</span>
                <span className={[tableStyles.sub, tableStyles.mono].join(' ')}>{m.id}</span>
              </td>
              <td>{m.type}</td>
              <td>
                <Badge tone={m.status === 'under-maintenance' ? 'warn' : 'ok'}>
                  {t(`machines.status.${m.status}`)}
                </Badge>
              </td>
              <td className={tableStyles.num}>{formatHours(m.hoursThisMonth)}</td>
            </tr>
          ))}
        </tbody>
      </DataTable>
      <p className={styles.hint}>{t('machines.masterDataHint')}</p>
    </>
  );
}
