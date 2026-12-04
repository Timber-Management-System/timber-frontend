import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import styles from './page.module.css';

export default function Page() {
  return (
    <div className={styles.container}>
      {/* Page Header */}
      <div className={styles.header}>
        <div>
          <div className={styles.breadcrumb}>Reports / Traceability & audit</div>
          <h1 className={styles.title}>Traceability & audit report</h1>
        </div>
        <div className={styles.actions}>
          <Button variant="secondary">Share read-only link</Button>
          <Button variant="primary" leftIcon={<Icon name="download" />}>
            Export PDF
          </Button>
        </div>
      </div>

      {/* Info Banner */}
      <div className={styles.infoBanner}>
        <Icon name="info" />
        <span>Regulator / auditor view: read-only. Every figure links to its source record and audit trail.</span>
      </div>

      {/* Filter Section */}
      <div className={styles.filterSection}>
        <div className={styles.filterGroup}>
          <label>Trace from</label>
          <input aria-label="Trace from" type="text" placeholder="Invoice, item, log or permit" className={styles.input} />
        </div>
        <div className={styles.filterGroup}>
          <label>Period</label>
          <input aria-label="Period" type="date" className={styles.input} />
        </div>
        <div className={styles.filterGroup}>
          <label>Permit</label>
          <select aria-label="Permit" className={styles.input}>
            <option>All</option>
          </select>
        </div>
        <Button variant="primary" className={styles.generateBtn}>Generate</Button>
      </div>

      {/* Traceability Flow Map */}
      <div className={styles.flowContainer}>
        <div className={styles.flowStep}>
          <span className={styles.flowLabel}>Customer</span>
          <span className={styles.flowValue}>ABC Const.</span>
        </div>
        <Icon name="chevronRight" className={styles.flowArrow} />
        
        <div className={styles.flowStep}>
          <span className={styles.flowLabel}>Invoice</span>
          <span className={styles.flowValue}>INV-2041</span>
        </div>
        <Icon name="chevronRight" className={styles.flowArrow} />
        
        <div className={styles.flowStep}>
          <span className={styles.flowLabel}>Finished</span>
          <span className={styles.flowValue}>FT-0101</span>
        </div>
        <Icon name="chevronRight" className={styles.flowArrow} />
        
        <div className={styles.flowStep}>
          <span className={styles.flowLabel}>Production</span>
          <span className={styles.flowValue}>PO-060</span>
        </div>
        <Icon name="chevronRight" className={styles.flowArrow} />
        
        <div className={styles.flowStep}>
          <span className={styles.flowLabel}>Log</span>
          <span className={styles.flowValue}>LOG-001</span>
        </div>
        <Icon name="chevronRight" className={styles.flowArrow} />
        
        <div className={styles.flowStep}>
          <span className={styles.flowLabel}>Tree</span>
          <span className={styles.flowValue}>TREE-025</span>
        </div>
        <Icon name="chevronRight" className={styles.flowArrow} />
        
        <div className={styles.flowStep}>
          <span className={styles.flowLabel}>Permit</span>
          <span className={styles.flowValue}>PER-010</span>
        </div>
      </div>

      {/* Permit Reconciliation Table */}
      <div className={styles.tableContainer}>
        <div className={styles.tableHeader}>
          <h2>Permit reconciliation (m³)</h2>
        </div>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>PERMIT</th>
              <th>QUOTA</th>
              <th>FELLED</th>
              <th>RECEIVED AT MILL</th>
              <th>PROCESSED</th>
              <th>SOLD</th>
              <th>UNACCOUNTED</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>PER-010</td>
              <td>100</td>
              <td>80.00</td>
              <td>78.74</td>
              <td>76.10</td>
              <td>52.40</td>
              <td>1.26</td>
              <td><span className={styles.badgeWarning}>Investigation</span></td>
            </tr>
            <tr>
              <td>PER-011</td>
              <td>60</td>
              <td>15.00</td>
              <td>15.00</td>
              <td>9.80</td>
              <td>6.00</td>
              <td>0.00</td>
              <td><span className={styles.badgeSuccess}>Reconciled</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Footer Note */}
      <div className={styles.footerNote}>
        <strong>NOTE — BR-09:</strong> records tied to a permit cannot be deleted; corrections show here as logged adjustments.
      </div>
    </div>
  );
}