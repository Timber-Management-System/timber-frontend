'use client';

import Link from 'next/link';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { useStockItemDetail } from '../hooks/useStockItemDetail';
import styles from './StockItemDetailPage.module.css';

interface StockItemDetailPageProps {
  itemId: string;
}

export function StockItemDetailPage({ itemId }: StockItemDetailPageProps) {
  const { detail, viewState, errorMessage, retry } = useStockItemDetail(itemId);

  if (viewState === 'loading') {
    return (
      <div className={styles.notFoundWrapper}>
        <div role="status">Loading stock item...</div>
      </div>
    );
  }

  if (viewState === 'error') {
    return (
      <div className={styles.notFoundWrapper}>
        <h2>Unable to load stock item</h2>
        <p>{errorMessage || 'The server did not answer. Try again.'}</p>
        <div className={styles.headerActions}>
          <Button variant="primary" onClick={retry}>
            Try again
          </Button>
          <Link href="/reports/inventory-ageing">
            <Button variant="secondary">Back to report</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (viewState === 'not_found' || !detail) {
    return (
      <div className={styles.notFoundWrapper}>
        <h2>Stock Item Not Found</h2>
        <p>No inventory record matching identifier &ldquo;{itemId}&rdquo; was found.</p>
        <Link href="/reports/inventory-ageing">
          <Button variant="primary">Back to report</Button>
        </Link>
      </div>
    );
  }

  const { item, originChain: origin, movements } = detail;

  return (
    <div className={styles.pageContainer}>
      {/* Top Breadcrumb & Reference */}
      <div className={styles.topBar}>
        <div className={styles.breadcrumb}>
          <Link href="/reports" className={styles.crumbLink}>
            Reports
          </Link>
          <span className={styles.crumbSep}>/</span>
          <Link href="/reports/inventory-ageing" className={styles.crumbLink}>
            Inventory &amp; Ageing
          </Link>
          <span className={styles.crumbSep}>/</span>
          <span className={styles.crumbActive}>{item.itemCode}</span>
        </div>
        <div className={styles.timestampBadge}>Stock item #{item.id}</div>
      </div>

      {/* Title & Actions */}
      <div className={styles.titleSection}>
        <div>
          <h1 className={styles.title}>Stock Item {item.itemCode}</h1>
          <p className={styles.subtitle}>
            {item.type} · {item.species} · Grade {item.grade} · {item.size}
          </p>
        </div>
        <div className={styles.headerActions}>
          <Link href="/reports/inventory-ageing">
            <Button variant="secondary" leftIcon={<Icon name="arrowUpRight" />}>
              Back to report
            </Button>
          </Link>
          <Button
            variant="secondary"
            onClick={() => window.print()}
            leftIcon={<Icon name="file" />}
          >
            Export PDF
          </Button>
        </div>
      </div>

      {/* Two Column Cards: Item details & Age */}
      <div className={styles.overviewGrid}>
        {/* Item Details Card */}
        <div className={styles.card}>
          <h2 className={styles.cardHeading}>Item details</h2>
          <div className={styles.detailsGrid}>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>Item code</span>
              <div className={`${styles.fieldBox} ${styles.monoVal}`}>{item.itemCode}</div>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>Type</span>
              <div className={styles.fieldBox}>{item.type}</div>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>Species</span>
              <div className={styles.fieldBox}>{item.species}</div>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>Grade</span>
              <div className={styles.fieldBox}>{item.grade}</div>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>Size</span>
              <div className={styles.fieldBox}>{item.size}</div>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>Volume (m³)</span>
              <div className={`${styles.fieldBox} ${styles.monoVal}`}>{item.quantityM3.toFixed(3)}</div>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>Storage location</span>
              <div className={styles.fieldBox}>{item.location}</div>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>Reference</span>
              <div className={`${styles.fieldBox} ${styles.monoVal}`}>{item.reference}</div>
            </div>
            <div className={styles.fieldItem}>
              <span className={styles.fieldLabel}>Status</span>
              <div className={styles.fieldBox}>
                <span className={styles.statusPill}>{item.status}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Age Card */}
        <div className={styles.card}>
          <h2 className={styles.cardHeading}>Age</h2>
          <div className={styles.ageValue}>{item.ageDays} days</div>
          <div className={styles.ageBucketBadge}>
            {item.ageDays <= 30
              ? '0–30 days'
              : item.ageDays <= 60
              ? '31–60 days'
              : item.ageDays <= 90
              ? '61–90 days'
              : '90+ days'}
          </div>

          <div className={styles.ageSourceSection}>
            <span className={styles.fieldLabel}>Age counted from</span>
            <div className={styles.fieldBox}>
              Record created date · {item.receivedDate || '-'}
            </div>
            <span className={styles.footnote}>
              Age is counted from the date the stock record was created.
            </span>
          </div>
        </div>
      </div>

      {/* Origin Chain (Traceability · FR-33) */}
      <div className={styles.card}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.cardHeading}>Origin chain</h2>
          <span className={styles.refTag}>Traceability · FR-33</span>
        </div>

        <div className={styles.chainContainer}>
          <div className={styles.chainNode}>
            <span className={styles.nodeCategory}>Permit</span>
            <span className={styles.nodeId}>{origin.permit}</span>
            <span className={styles.nodeMeta}>{origin.permitDesc}</span>
          </div>

          <span className={styles.chainArrow}>&rarr;</span>

          <div className={styles.chainNode}>
            <span className={styles.nodeCategory}>Tree</span>
            <span className={styles.nodeId}>{origin.tree}</span>
            <span className={styles.nodeMeta}>{origin.treeDesc}</span>
          </div>

          <span className={styles.chainArrow}>&rarr;</span>

          <div className={styles.chainNode}>
            <span className={styles.nodeCategory}>Log</span>
            <span className={styles.nodeId}>{origin.log}</span>
            <span className={styles.nodeMeta}>{origin.logDesc}</span>
          </div>

          <span className={styles.chainArrow}>&rarr;</span>

          <div className={styles.chainNode}>
            <span className={styles.nodeCategory}>Receipt</span>
            <span className={styles.nodeId}>{origin.receipt}</span>
            <span className={styles.nodeMeta}>{origin.receiptDate}</span>
          </div>

          <span className={styles.chainArrow}>&rarr;</span>

          <div className={styles.chainNode}>
            <span className={styles.nodeCategory}>Processing order</span>
            <span className={styles.nodeId}>{origin.processingOrder}</span>
            <span className={styles.nodeMeta}>{origin.processingDate}</span>
          </div>

          <span className={styles.chainArrow}>&rarr;</span>

          <div className={`${styles.chainNode} ${styles.chainNodeActive}`}>
            <span className={styles.nodeCategory}>Finished item</span>
            <span className={styles.nodeId}>{origin.finishedItem}</span>
            <span className={styles.nodeMeta}>{origin.rack}</span>
          </div>
        </div>
      </div>

      {/* Movement Timeline (Stock movements · FR-31) */}
      <div className={styles.card}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.cardHeading}>Movement timeline</h2>
          <span className={styles.refTag}>Stock movements · FR-31</span>
        </div>

        <DataTable
          caption="Movement timeline"
          minWidth={760}
          empty={
            <EmptyState
              icon="search"
              title="No stock movements recorded for this item."
            />
          }
        >
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Movement</th>
              <th scope="col">From</th>
              <th scope="col">To</th>
              <th scope="col" className={tableStyles.num}>Volume (m³)</th>
              <th scope="col">By</th>
              <th scope="col">Reference</th>
            </tr>
          </thead>
          <tbody>
            {movements.map((m, idx) => (
              <tr key={`${m.reference}-${idx}`}>
                <td>{m.date}</td>
                <td className={tableStyles.strong}>{m.movement}</td>
                <td>{m.from}</td>
                <td>{m.to}</td>
                <td className={tableStyles.num}>{m.volumeM3.toFixed(3)}</td>
                <td>{m.by}</td>
                <td className={tableStyles.mono}>{m.reference}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </div>
    </div>
  );
}
