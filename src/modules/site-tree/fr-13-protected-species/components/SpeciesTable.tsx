'use client';

/**
 * FR-13 Protected species (BR-02). The list FR-12 uses to block felling approval.
 * BR-09: species are never deleted, they are deactivated with a reason (and can be reactivated).
 */
import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { Icon } from '@/shared/components/ui/Icon';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useSpecies } from '../hooks/useSpecies';
import type { ProtectedSpecies } from '../types/species';

import { AddSpeciesDialog } from './AddSpeciesDialog';
import styles from './SpeciesTable.module.css';

export function SpeciesTable() {
  const t = useT();
  const canEdit = usePermission('trees-felling', 'U');
  const { species, loading, loadFailed, add, setActive } = useSpecies();
  const [addOpen, setAddOpen] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<ProtectedSpecies | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleAdd(name: string, reason: string) {
    const problem = await add(name, reason);
    if (!problem) {
      setAddOpen(false);
      setMessage(t('protectedSpecies.added', { name: name.trim() }));
    }
    return problem;
  }

  async function reactivate(item: ProtectedSpecies) {
    await setActive(item.id, true);
    setMessage(t('protectedSpecies.reactivated', { name: item.name }));
  }

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('siteLot.module') }, { label: t('protectedSpecies.title') }]}
        title={t('protectedSpecies.title')}
        description={t('protectedSpecies.description')}
        actions={
          canEdit && (
            <Button leftIcon={<Icon name="plus" size={16} />} onClick={() => setAddOpen(true)}>
              {t('protectedSpecies.add')}
            </Button>
          )
        }
      />

      <div className={styles.message} aria-live="polite">
        {message && <Callout tone="ok">{message}</Callout>}
        {loadFailed && <Callout tone="crit">{t('common.loadError')}</Callout>}
      </div>

      <section className={styles.card} aria-label={t('protectedSpecies.title')}>
        {loading ? (
          <p className={styles.empty}>{t('common.loading')}</p>
        ) : species.length === 0 ? (
          <p className={styles.empty}>{t('common.noRecords')}</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t('protectedSpecies.name')}</th>
                  <th scope="col">{t('protectedSpecies.reason')}</th>
                  <th scope="col">{t('protectedSpecies.status')}</th>
                  {canEdit && <th scope="col">{t('common.actions')}</th>}
                </tr>
              </thead>
              <tbody>
                {species.map((item) => (
                  <tr key={item.id}>
                    <td className={styles.name}>{item.name}</td>
                    <td>
                      {item.reason}
                      {!item.active && item.deactivateReason && (
                        <span className={styles.note}>
                          {t('protectedSpecies.deactivatedBecause', { reason: item.deactivateReason })}
                        </span>
                      )}
                    </td>
                    <td>
                      <Badge tone={item.active ? 'ok' : 'neutral'}>
                        {item.active ? t('protectedSpecies.protected') : t('protectedSpecies.inactive')}
                      </Badge>
                    </td>
                    {canEdit && (
                      <td>
                        {item.active ? (
                          <Button size="sm" variant="secondary" onClick={() => setDeactivateTarget(item)}>
                            {t('protectedSpecies.deactivate')}
                            <span className="sr-only"> {item.name}</span>
                          </Button>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => reactivate(item)}>
                            {t('protectedSpecies.reactivate')}
                            <span className="sr-only"> {item.name}</span>
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AddSpeciesDialog open={addOpen} onClose={() => setAddOpen(false)} onSubmit={handleAdd} />

      <ConfirmDialog
        open={deactivateTarget !== null}
        onClose={() => setDeactivateTarget(null)}
        title={t('protectedSpecies.deactivateTitle', { name: deactivateTarget?.name ?? '' })}
        description={t('protectedSpecies.deactivateDescription')}
        confirmLabel={t('protectedSpecies.deactivate')}
        tone="danger"
        reason={{ label: t('common.reason'), required: true }}
        onConfirm={async (reason) => {
          if (deactivateTarget) {
            await setActive(deactivateTarget.id, false, reason);
            setMessage(t('protectedSpecies.deactivated', { name: deactivateTarget.name }));
          }
        }}
      />
    </div>
  );
}
