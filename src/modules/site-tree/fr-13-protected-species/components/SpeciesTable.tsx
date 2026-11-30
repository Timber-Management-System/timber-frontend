'use client';

import { useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { useSpecies } from '../hooks/useSpecies';
import { AddSpeciesDialog } from './AddSpeciesDialog';
import styles from './SpeciesTable.module.css';

export function SpeciesTable() {
  const { species, loading, error, add, remove } = useSpecies();
  const [dialogOpen, setDialogOpen] = useState(false);

  async function handleSubmit(name: string, reason: string) {
    const ok = await add(name, reason);
    if (ok) {
      setDialogOpen(false);
    }
  }

  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h2 className={styles.title}>Protected species</h2>
        <Button size="sm" onClick={() => setDialogOpen(true)}>
          Add species
        </Button>
      </div>

      {error && !dialogOpen && <div className={styles.error}>{error}</div>}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Species</th>
              <th>Reason</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {species.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.reason}</td>
                <td>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => remove(item.id)}
                  >
                    Remove
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {dialogOpen && (
        <AddSpeciesDialog
          error={error}
          onSubmit={handleSubmit}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </div>
  );
}