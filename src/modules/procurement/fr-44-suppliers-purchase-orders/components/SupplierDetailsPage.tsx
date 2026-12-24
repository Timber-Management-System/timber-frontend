'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '@/shared/lib/api-client';
import { Badge } from '@/shared/components/ui/Badge';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import styles from './SupplierDetailsPage.module.css';

type Supplier = {
  id: number;
  supplierCode: string;
  name: string | null;
  category: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  taxNo: string | null;
  paymentTermsDays: number | null;
  rating: number | null;
  status: string;
  blockReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
};

function statusTone(status: string): 'ok' | 'neutral' | 'crit' {
  if (status === 'APPROVED') return 'ok';
  if (status === 'BLOCKED') return 'crit';
  return 'neutral';
}

function displayValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return 'Not provided';
  }
  return String(value);
}

export function SupplierDetailsPage() {
  const params = useParams<{ supplierId: string }>();
  const supplierId = params.supplierId;

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadSupplier() {
      try {
        setLoading(true);
        setError('');

        const response = await api.get<Supplier>(
          `/procurement/suppliers/${supplierId}`
        );

        if (active) {
          setSupplier(response);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load supplier details.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (supplierId) {
      void loadSupplier();
    }

    return () => {
      active = false;
    };
  }, [supplierId]);

  const breadcrumb = [
    { label: 'Dashboard', href: '/dashboard' },
    { label: 'Procurement' },
    { label: 'Suppliers', href: '/procurement/suppliers' },
    { label: 'Supplier Details' },
  ];

  if (loading) {
    return (
      <div className={styles.page}>
        <PageHeader title="Supplier Details" breadcrumb={breadcrumb} />
        <Card className={styles.notFound}>
          <p>Loading supplier details...</p>
        </Card>
      </div>
    );
  }

  if (error || !supplier) {
    return (
      <div className={styles.page}>
        <PageHeader title="Supplier Details" breadcrumb={breadcrumb} />
        <Card className={styles.notFound}>
          <Icon name="info" size={22} />
          <h2>{error ? 'Unable to Load Supplier' : 'Supplier Not Found'}</h2>
          <p>{error || 'The requested supplier record could not be found.'}</p>
          <Link href="/procurement/suppliers" className={styles.backLink}>
            <Icon name="arrowLeft" size={16} />
            Back to Suppliers
          </Link>
        </Card>
      </div>
    );
  }

  const details = [
    { label: 'Supplier Code', value: supplier.supplierCode },
    { label: 'Database ID', value: supplier.id },
    { label: 'Supplier Name', value: displayValue(supplier.name) },
    { label: 'Supplier Category', value: displayValue(supplier.category) },
    { label: 'Contact Person', value: displayValue(supplier.contactName) },
    { label: 'Phone Number', value: displayValue(supplier.phone) },
    { label: 'Email Address', value: displayValue(supplier.email) },
    { label: 'Address', value: displayValue(supplier.address) },
    { label: 'Tax Number', value: displayValue(supplier.taxNo) },
    {
      label: 'Payment Terms',
      value:
        supplier.paymentTermsDays === null
          ? 'Not provided'
          : `${supplier.paymentTermsDays} days`,
    },
    {
      label: 'Rating',
      value:
        supplier.rating === null
          ? 'Not provided'
          : `${supplier.rating} / 5`,
    },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Supplier Details"
        breadcrumb={breadcrumb}
        description="View the registered supplier information and contact details."
        actions={
          <div className={styles.headerActions}>
            <Link href="/procurement/suppliers" className={styles.backLink}>
              <Icon name="arrowLeft" size={16} />
              Back to List
            </Link>
            {supplier.status === 'PENDING' && (
              <Link
                href={`/procurement/suppliers/${supplier.id}/edit`}
                className={styles.editLink}
              >
                <Icon name="edit" size={16} />
                Edit Supplier
              </Link>
            )}
          </div>
        }
      />

      <Card className={styles.profileCard}>
        <div className={styles.profileHeader}>
          <div className={styles.avatar}>
            <Icon name="users" size={25} />
          </div>
          <div className={styles.profileInfo}>
            <h2>{displayValue(supplier.name)}</h2>
            <span>{supplier.supplierCode}</span>
          </div>
          <Badge tone={statusTone(supplier.status)}>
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
              <Badge tone={statusTone(supplier.status)}>
                {supplier.status}
              </Badge>
            </div>
          </div>

          {supplier.status === 'BLOCKED' && (
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>Block Reason</span>
              <strong className={styles.detailValue}>
                {displayValue(supplier.blockReason)}
              </strong>
            </div>
          )}

          <div className={styles.detailItem}>
            <span className={styles.detailLabel}>Created At</span>
            <strong className={styles.detailValue}>
              {displayValue(supplier.createdAt)}
            </strong>
          </div>

          <div className={styles.detailItem}>
            <span className={styles.detailLabel}>Last Updated</span>
            <strong className={styles.detailValue}>
              {displayValue(supplier.updatedAt)}
            </strong>
          </div>
        </div>
      </Card>

      <div className={styles.bottomActions}>
        <Link href="/procurement/suppliers" className={styles.backLink}>
          <Icon name="arrowLeft" size={16} />
          Back to Supplier List
        </Link>
        {supplier.status === 'PENDING' && (
          <Link
            href={`/procurement/suppliers/${supplier.id}/edit`}
            className={styles.editLink}
          >
            <Icon name="edit" size={16} />
            Edit Supplier
          </Link>
        )}
      </div>
    </div>
  );
}
