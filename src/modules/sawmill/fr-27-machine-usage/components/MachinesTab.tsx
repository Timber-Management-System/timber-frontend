'use client';

import type { Machine, MachineStatus } from '../types';
import styles from './machines.module.css';

const STATUS_LABEL: Record<MachineStatus, string> = {
  active: 'Active',
  'under-maintenance': 'Under maintenance',
};

export function MachinesTab({ machines }: { machines: Machine[] }) {
  return (
    <>
      <div className={`${styles.card} ${styles.tableScroll}`}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Machine</th>
              <th>Type</th>
              <th>Status</th>
              <th>Hours this month</th>
            </tr>
          </thead>
          <tbody>
            {machines.map((m: Machine) => (
              <tr key={m.id}>
                <td data-label="Machine">{m.name}</td>
                <td data-label="Type">{m.type}</td>
                <td data-label="Status">
                  <span
                    className={`${styles.pill} ${
                      m.status === 'under-maintenance' ? styles.pillWarn : ''
                    }`}
                  >
                    {STATUS_LABEL[m.status]}
                  </span>
                </td>
                <td data-label="Hours this month">
                  {m.hoursThisMonth.toFixed(1)} h
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.hint}>
        Machine types and status values come from master data (FR-57).
      </p>
    </>
  );
}