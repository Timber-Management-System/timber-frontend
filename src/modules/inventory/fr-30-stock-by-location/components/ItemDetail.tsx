'use client';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';

import { useStockCopy } from '../copy';
import type { StockItem } from '../types';
import { availableM3, fmt, stockStatus } from '../utils';
import styles from './styles.module.css';

/** Details of one stock line. */
export function ItemDetail({ item, onClose }: { item: StockItem; onClose: () => void }) {
  const copy = useStockCopy();
  const st = stockStatus(item);
  const t = copy.page;
  const facts: [string, string][] = [
    [t.cols.type, copy.itemType[item.type]],
    [t.cols.species, item.species],
    [t.cols.grade, item.grade ?? '-'],
    [t.cols.size, item.size],
    [t.cols.location, item.location],
    [copy.detail.onHand, `${fmt(item.onHandM3)} m³`],
    [copy.detail.reserved, `${fmt(item.reservedM3)} m³`],
    [copy.detail.available, `${fmt(availableM3(item))} m³`],
  ];
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      closeOnEscape={false}
      eyebrow={copy.kicker}
      title={item.code}
      description={`${item.species} · ${item.location}`}
      closeLabel={copy.close}
      footer={
        <Button variant="secondary" onClick={onClose}>
          {copy.close}
        </Button>
      }
    >
      <FormSection number="01" title={copy.detail.sectionStock}>
        <FullWidth>
          <Badge tone={st.tone}>{copy.stockStatus[st.key]}</Badge>
        </FullWidth>
        <FullWidth>
          <dl className={styles.facts}>
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </FullWidth>
      </FormSection>
      {item.type === 'finished' && (
        <FormSection number="02" title={copy.detail.reservations} columns={1}>
          {item.reservations.length === 0 ? (
            <span className={styles.hint}>{copy.detail.noReservations}</span>
          ) : (
            <ul className={styles.list}>
              {item.reservations.map((r, i) => (
                <li key={`${r.reference}-${i}`}>
                  <span className={styles.mono}>{r.reference || copy.detail.noReference}</span> · {fmt(r.qtyM3)} m³
                </li>
              ))}
            </ul>
          )}
        </FormSection>
      )}
    </Dialog>
  );
}
