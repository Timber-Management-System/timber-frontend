'use client';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Icon } from '@/shared/components/ui/Icon';

import type { TransportPermit } from '../types/transport-permit.types';

import {
  PERMIT_SCOPE_LABEL,
  PERMIT_STATUS_LABEL,
  PERMIT_STATUS_TONE,
} from './status';
import styles from './TransportPermitsPage.module.css';

export function DeliveryNotePreviewDialog({
  permit,
  onClose,
}: {
  permit: TransportPermit;
  onClose: () => void;
}) {
  function handlePrint() {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      eyebrow="BR-04 · OFFICIAL TRANSPORT PERMIT & DELIVERY NOTE PASS"
      title={`Delivery Note ${permit.deliveryNoteRef} · ${permit.permitId}`}
      description="Checkpoint & Forest Officer verification copy. Present with vehicle and QR-tagged timber load."
      closeLabel="Close"
      footerStart={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
      footer={
        <Button
          variant="primary"
          leftIcon={<Icon name="file" size={16} />}
          onClick={handlePrint}
        >
          Print Delivery Note
        </Button>
      }
    >
      <div className={styles.printSheet}>
        <div className={styles.printHeader}>
          <div>
            <p className={styles.printOrg}>TIMBER PRODUCTION & INVENTORY MANAGEMENT SYSTEM</p>
            <h3 className={styles.printDocTitle}>
              AUTHORIZED TIMBER TRANSPORT PERMIT & DELIVERY NOTE
            </h3>
            <p className={styles.printSub}>
              BR-04 & BR-06 Compliance Document · Quick Solutions (Pvt) Ltd
            </p>
          </div>
          <div className={styles.printQrBadge}>
            <span className={styles.mono}>{permit.permitId}</span>
            <Badge tone={PERMIT_STATUS_TONE[permit.status]}>
              {PERMIT_STATUS_LABEL[permit.status]}
            </Badge>
          </div>
        </div>

        <dl className={styles.details}>
          <div>
            <dt>Transport Permit ID</dt>
            <dd className={styles.mono}>{permit.permitId}</dd>
          </div>
          <div>
            <dt>Delivery Note Reference (BR-04)</dt>
            <dd className={styles.mono}>{permit.deliveryNoteRef}</dd>
          </div>
          <div>
            <dt>Allocation Scope (FR-08)</dt>
            <dd>
              {PERMIT_SCOPE_LABEL[permit.scope]}
              {permit.scope === 'PER_CONSIGNMENT' &&
                ` (${permit.completedTripsCount ?? 0} of ${permit.scheduledTripsCount ?? 3} Batch Trips)`}
            </dd>
          </div>
          <div>
            <dt>Trip / Consignment Reference</dt>
            <dd className={styles.mono}>{permit.tripOrConsignmentRef}</dd>
          </div>
          <div>
            <dt>Parent Felling Permit (BR-01)</dt>
            <dd className={styles.mono}>{permit.parentFellingPermit}</dd>
          </div>
          <div>
            <dt>Vehicle & Authorized Route</dt>
            <dd className={styles.mono}>{permit.vehicleAndRoute}</dd>
          </div>
          {permit.driverName && (
            <div>
              <dt>Assigned Driver</dt>
              <dd>{permit.driverName}</dd>
            </div>
          )}
          <div>
            <dt>Authorized Volume (Smalian Under-Bark, BR-15)</dt>
            <dd className={styles.mono}>
              {permit.volumeM3.toFixed(2)} m³ ({permit.qrLogCount} QR Logs)
            </dd>
          </div>
          <div>
            <dt>Traceable QR Logs Manifest (BR-03)</dt>
            <dd className={styles.mono}>{permit.traceableLogsSummary}</dd>
          </div>
          <div>
            <dt>Validity Period (FR-07 / BR-06)</dt>
            <dd className={styles.mono}>
              {permit.issuedDate} → {permit.expiryDate}
            </dd>
          </div>
        </dl>

        <div className={styles.printSignatures}>
          <div className={styles.printSigBox}>
            <span className={styles.printSigLine} />
            <span>Compliance Officer Signature</span>
          </div>
          <div className={styles.printSigBox}>
            <span className={styles.printSigLine} />
            <span>Driver / Carrier Signature</span>
          </div>
          <div className={styles.printSigBox}>
            <span className={styles.printSigLine} />
            <span>Forest Checkpoint / Sawmill Stamp</span>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
