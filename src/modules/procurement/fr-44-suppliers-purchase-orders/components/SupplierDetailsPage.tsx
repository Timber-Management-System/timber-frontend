'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Badge } from '@/shared/components/ui/Badge';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { approveSupplier, blockSupplier, getSupplier } from '../api/procurement.api';
import { supplierCategoryLabel } from '../types/suppliers-purchase-orders.types';
import { errorText, useRecord } from '@/shared/hooks/useRecord';
import type { Supplier } from '../types/suppliers-purchase-orders.types';
import styles from './SupplierDetailsPage.module.css';

export function SupplierDetailsPage() {
  const { supplierId } = useParams<{ supplierId: string }>();
  const { data: supplier, error, loading, reload } = useRecord(() => getSupplier(supplierId), supplierId);
  const canApprove = usePermission('procurement', 'A');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function run(action: Promise<Supplier>) {
    setBusy(true);
    setMessage('');
    action
      .then(
        () => {
          setReason('');
          reload();
        },
        (failure: unknown) => setMessage(errorText(failure)),
      )
      .finally(() => setBusy(false));
  }

  if (!supplier) {
    return (
      <div className={styles.page}>
        <PageHeader
          title="Supplier Details"
          breadcrumb={[
            { label: 'Dashboard', href: '/dashboard' },
            { label: 'Procurement' },
            { label: 'Suppliers', href: '/procurement/suppliers' },
            { label: 'Supplier Details' },
          ]}
        />
        <Card className={styles.notFound}>
          <Icon name="info" size={22} />
          <h2>{loading ? 'Loading…' : 'Supplier Not Found'}</h2>
          <p>{error}</p>
          <Link href="/procurement/suppliers" className={styles.backLink}>
            <Icon name="arrowLeft" size={16} />
            Back to Suppliers
          </Link>
        </Card>
      </div>
    );
  }

  const details = [
    { label: 'Supplier ID', value: supplier.code },
    { label: 'Supplier Name', value: supplier.name },
    { label: 'Supplier Category', value: supplierCategoryLabel(supplier.category) },
    { label: 'Contact Person', value: supplier.contactPerson },
    { label: 'Phone Number', value: supplier.phone },
    { label: 'Email Address', value: supplier.email },
    { label: 'Address', value: supplier.address || 'Not provided' },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Supplier Details"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Suppliers', href: '/procurement/suppliers' },
          { label: 'Supplier Details' },
        ]}
        description="View the registered supplier information and contact details."
        actions={
          <div className={styles.headerActions}>
            <Link href="/procurement/suppliers" className={styles.backLink}>
              <Icon name="arrowLeft" size={16} />
              Back to List
            </Link>
            <Link
              href={`/procurement/suppliers/${supplier.id}/edit`}
              className={styles.editLink}
            >
              <Icon name="edit" size={16} />
              Edit Supplier
            </Link>
          </div>
        }
      />

      <Card className={styles.profileCard}>
        <div className={styles.profileHeader}>
          <div className={styles.avatar}>
            <Icon name="users" size={25} />
          </div>
          <div className={styles.profileInfo}>
            <h2>{supplier.name}</h2>
            <span>{supplier.code}</span>
          </div>
          <Badge tone={supplier.status === 'Active' ? 'ok' : supplier.status === 'Pending' ? 'warn' : 'crit'}>
            {supplier.status}
          </Badge>
        </div>
      </Card>

      <Card className={styles.detailsCard}>
        <div className={styles.sectionHeading}>
          <div className={styles.sectionIcon}>
            <Icon name="clipboard" size={19} />
          </div>
          <div>
            <h2>Supplier Information</h2>
            <p>Registered supplier details and contact information.</p>
          </div>
        </div>

        <div className={styles.detailsGrid}>
          {details.map((detail) => (
            <div className={styles.detailItem} key={detail.label}>
              <span className={styles.detailLabel}>{detail.label}</span>
              <strong className={styles.detailValue}>{detail.value}</strong>
            </div>
          ))}
          <div className={styles.detailItem}>
            <span className={styles.detailLabel}>Supplier Status</span>
            <div>
              <Badge tone={supplier.status === 'Active' ? 'ok' : supplier.status === 'Pending' ? 'warn' : 'crit'}>
                {supplier.status}
              </Badge>
            </div>
          </div>
        </div>
      </Card>

      {canApprove && (
        <Card title="Approval" subtitle="Only active suppliers can be chosen on a purchase order.">
          <div className={styles.headerActions}>
            {supplier.status !== 'Active' && (
              <Button disabled={busy} onClick={() => run(approveSupplier(supplier))}>
                Approve Supplier
              </Button>
            )}
            {supplier.status !== 'Blocked' && (
              <>
                <input
                  aria-label="Reason for blocking"
                  placeholder="Reason for blocking"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
                <Button
                  variant="secondary"
                  disabled={busy || !reason.trim()}
                  onClick={() => run(blockSupplier(supplier, reason.trim()))}
                >
                  Block Supplier
                </Button>
              </>
            )}
          </div>
          {message && <p role="alert">{message}</p>}
        </Card>
      )}

      <div className={styles.bottomActions}>
        <Link href="/procurement/suppliers" className={styles.backLink}>
          <Icon name="arrowLeft" size={16} />
          Back to Supplier List
        </Link>
        <Link
          href={`/procurement/suppliers/${supplier.id}/edit`}
          className={styles.editLink}
        >
          <Icon name="edit" size={16} />
          Edit Supplier
        </Link>
      </div>
    </div>
  );
}
