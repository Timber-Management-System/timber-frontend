'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Badge } from '@/shared/components/ui/Badge';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import styles from './SupplierDetailsPage.module.css';

const suppliers = [
  { id: 'SUP-001', name: 'Lanka Timber Suppliers', category: 'Timber', contactPerson: 'Nimal Perera', phone: '071 234 5678', email: 'info@lankatimber.lk', status: 'Active' },
  { id: 'SUP-002', name: 'Green Wood Industries', category: 'Timber', contactPerson: 'Kamal Silva', phone: '077 345 6789', email: 'sales@greenwood.lk', status: 'Active' },
  { id: 'SUP-003', name: 'Forest Products Lanka', category: 'Raw Materials', contactPerson: 'Sunil Fernando', phone: '076 456 7890', email: 'contact@forestproducts.lk', status: 'Active' },
  { id: 'SUP-004', name: 'ABC Hardware', category: 'Hardware', contactPerson: 'Ruwan Jayasinghe', phone: '075 567 8901', email: 'abc@hardware.lk', status: 'Inactive' },
  { id: 'SUP-005', name: 'National Timber Mart', category: 'Timber', contactPerson: 'Saman Kumara', phone: '072 678 9012', email: 'info@nationaltimber.lk', status: 'Active' },
  { id: 'SUP-006', name: 'Prime Packaging Solutions', category: 'Packaging', contactPerson: 'Dilshan Perera', phone: '070 789 0123', email: 'prime@packaging.lk', status: 'Active' },
  { id: 'SUP-007', name: 'Wood Tech Supplies', category: 'Equipment', contactPerson: 'Ajith Silva', phone: '078 890 1234', email: 'woodtech@example.lk', status: 'Inactive' },
  { id: 'SUP-008', name: 'Ceylon Forest Resources', category: 'Raw Materials', contactPerson: 'Chamara Bandara', phone: '074 901 2345', email: 'ceylonforest@example.lk', status: 'Active' },
];

export function SupplierDetailsPage() {
  const params = useParams<{ supplierId: string }>();
  const supplier = suppliers.find((item) => item.id === params.supplierId);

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
          <h2>Supplier Not Found</h2>
          <p>The requested supplier record could not be found.</p>
          <Link href="/procurement/suppliers" className={styles.backLink}>
            <Icon name="arrowLeft" size={16} />
            Back to Suppliers
          </Link>
        </Card>
      </div>
    );
  }

  const details = [
    { label: 'Supplier ID', value: supplier.id },
    { label: 'Supplier Name', value: supplier.name },
    { label: 'Supplier Category', value: supplier.category },
    { label: 'Contact Person', value: supplier.contactPerson },
    { label: 'Phone Number', value: supplier.phone },
    { label: 'Email Address', value: supplier.email },
    { label: 'Address', value: 'Not provided' },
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
            <span>{supplier.id}</span>
          </div>
          <Badge tone={supplier.status === 'Active' ? 'ok' : 'neutral'}>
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
              <Badge tone={supplier.status === 'Active' ? 'ok' : 'neutral'}>
                {supplier.status}
              </Badge>
            </div>
          </div>
        </div>
      </Card>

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
