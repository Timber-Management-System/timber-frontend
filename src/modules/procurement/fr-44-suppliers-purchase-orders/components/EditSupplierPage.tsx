'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import styles from './AddSupplierPage.module.css';

const suppliers = [
  { id: 'SUP-001', name: 'Lanka Timber Suppliers', category: 'Timber', contactPerson: 'Nimal Perera', phone: '071 234 5678', email: 'info@lankatimber.lk', address: 'Not provided', status: 'Active' },
  { id: 'SUP-002', name: 'Green Wood Industries', category: 'Timber', contactPerson: 'Kamal Silva', phone: '077 345 6789', email: 'sales@greenwood.lk', address: 'Not provided', status: 'Active' },
  { id: 'SUP-003', name: 'Forest Products Lanka', category: 'Raw Materials', contactPerson: 'Sunil Fernando', phone: '076 456 7890', email: 'contact@forestproducts.lk', address: 'Not provided', status: 'Active' },
  { id: 'SUP-004', name: 'ABC Hardware', category: 'Hardware', contactPerson: 'Ruwan Jayasinghe', phone: '075 567 8901', email: 'abc@hardware.lk', address: 'Not provided', status: 'Inactive' },
  { id: 'SUP-005', name: 'National Timber Mart', category: 'Timber', contactPerson: 'Saman Kumara', phone: '072 678 9012', email: 'info@nationaltimber.lk', address: 'Not provided', status: 'Active' },
  { id: 'SUP-006', name: 'Prime Packaging Solutions', category: 'Packaging', contactPerson: 'Dilshan Perera', phone: '070 789 0123', email: 'prime@packaging.lk', address: 'Not provided', status: 'Active' },
  { id: 'SUP-007', name: 'Wood Tech Supplies', category: 'Equipment', contactPerson: 'Ajith Silva', phone: '078 890 1234', email: 'woodtech@example.lk', address: 'Not provided', status: 'Inactive' },
  { id: 'SUP-008', name: 'Ceylon Forest Resources', category: 'Raw Materials', contactPerson: 'Chamara Bandara', phone: '074 901 2345', email: 'ceylonforest@example.lk', address: 'Not provided', status: 'Active' },
];

export function EditSupplierPage() {
  const params = useParams<{ supplierId: string }>();
  const supplier = suppliers.find((item) => item.id === params.supplierId);

  const [form, setForm] = useState(() => ({
    name: supplier?.name ?? '',
    category: supplier?.category ?? '',
    contactPerson: supplier?.contactPerson ?? '',
    phone: supplier?.phone ?? '',
    email: supplier?.email ?? '',
    address: supplier?.address === 'Not provided' ? '' : supplier?.address ?? '',
    status: supplier?.status ?? 'Active',
  }));

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  function updateField(field: string, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setMessage('');
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: Record<string, string> = {};

    if (!form.name.trim()) nextErrors.name = 'Supplier name is required.';
    if (!form.category) nextErrors.category = 'Please select a supplier category.';
    if (!form.phone.trim()) nextErrors.phone = 'Phone number is required.';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setMessage('Supplier details are valid. Updating will be enabled when the procurement API is available.');
  }

  if (!supplier) {
    return (
      <div className={styles.page}>
        <Card>
          <h2>Supplier Not Found</h2>
          <p>The requested supplier could not be found.</p>
          <Link href="/procurement/suppliers">Back to Suppliers</Link>
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Edit Supplier"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Suppliers', href: '/procurement/suppliers' },
          { label: supplier.id, href: `/procurement/suppliers/${supplier.id}` },
          { label: 'Edit Supplier' },
        ]}
        description="Update the supplier's contact and business information."
        actions={
          <Link href={`/procurement/suppliers/${supplier.id}`} className={styles.backLink}>
            <Icon name="arrowLeft" size={16} />
            Back to Supplier Details
          </Link>
        }
      />

      <form onSubmit={handleSubmit} noValidate>
        <Card title="Supplier Information" subtitle="Update the supplier's contact and business details.">
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="supplierId">Supplier ID</label>
              <input id="supplierId" value={supplier.id} readOnly className={styles.readOnly} />
              <small>Supplier ID cannot be changed.</small>
            </div>

            <div className={styles.field}>
              <label htmlFor="supplierName">Supplier Name <span>*</span></label>
              <input id="supplierName" value={form.name} onChange={(event) => updateField('name', event.target.value)} placeholder="Enter supplier name" aria-invalid={!!errors.name} />
              {errors.name && <small className={styles.error}>{errors.name}</small>}
            </div>

            <div className={styles.field}>
              <label htmlFor="category">Supplier Category <span>*</span></label>
              <select id="category" value={form.category} onChange={(event) => updateField('category', event.target.value)} aria-invalid={!!errors.category}>
                <option value="">Select category</option>
                <option value="Timber">Timber</option>
                <option value="Raw Materials">Raw Materials</option>
                <option value="Hardware">Hardware</option>
                <option value="Packaging">Packaging</option>
                <option value="Equipment">Equipment</option>
                <option value="Other">Other</option>
              </select>
              {errors.category && <small className={styles.error}>{errors.category}</small>}
            </div>

            <div className={styles.field}>
              <label htmlFor="contactPerson">Contact Person</label>
              <input id="contactPerson" value={form.contactPerson} onChange={(event) => updateField('contactPerson', event.target.value)} placeholder="Enter contact person's name" />
            </div>

            <div className={styles.field}>
              <label htmlFor="phone">Phone Number <span>*</span></label>
              <input id="phone" type="tel" value={form.phone} onChange={(event) => updateField('phone', event.target.value)} placeholder="Enter contact number" aria-invalid={!!errors.phone} />
              {errors.phone && <small className={styles.error}>{errors.phone}</small>}
            </div>

            <div className={styles.field}>
              <label htmlFor="email">Email Address</label>
              <input id="email" type="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} placeholder="example@supplier.com" aria-invalid={!!errors.email} />
              {errors.email && <small className={styles.error}>{errors.email}</small>}
            </div>

            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label htmlFor="address">Address</label>
              <textarea id="address" rows={3} value={form.address} onChange={(event) => updateField('address', event.target.value)} placeholder="Enter supplier address" />
            </div>

            <div className={styles.field}>
              <label htmlFor="status">Supplier Status</label>
              <select id="status" value={form.status} onChange={(event) => updateField('status', event.target.value)}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
              <small>Inactive suppliers cannot be selected for new transactions.</small>
            </div>
          </div>
        </Card>

        {message && (
          <div className={styles.notice} role="status">
            <Icon name="info" size={17} />
            {message}
          </div>
        )}

        <div className={styles.formActions}>
          <Link href={`/procurement/suppliers/${supplier.id}`} className={styles.cancelLink}>Cancel</Link>
          <Button type="submit" leftIcon={<Icon name="check" size={16} />}>
            Update Supplier
          </Button>
        </div>
      </form>
    </div>
  );
}