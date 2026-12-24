'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { api } from '@/shared/lib/api-client';
import styles from './AddSupplierPage.module.css';

type SupplierForm = {
  supplierCode: string;
  name: string;
  category: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  taxNo: string;
  paymentTermsDays: string;
};

export function AddSupplierPage() {
  const router = useRouter();

  const [form, setForm] = useState<SupplierForm>({
    supplierCode: '',
    name: '',
    category: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    taxNo: '',
    paymentTermsDays: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  function updateField(field: keyof SupplierForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setMessage('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: Record<string, string> = {};

    if (!form.supplierCode.trim()) {
      nextErrors.supplierCode = 'Supplier code is required.';
    }

    if (!form.name.trim()) {
      nextErrors.name = 'Supplier name is required.';
    }

    if (!form.category.trim()) {
      nextErrors.category = 'Please select a supplier category.';
    }

    if (!form.phone.trim()) {
      nextErrors.phone = 'Phone number is required.';
    }

    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (
      form.paymentTermsDays.trim() &&
      (!Number.isInteger(Number(form.paymentTermsDays)) ||
        Number(form.paymentTermsDays) < 0)
    ) {
      nextErrors.paymentTermsDays = 'Payment terms must be zero or a positive whole number.';
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    try {
      setSaving(true);
      setMessage('');

      const payload = {
        supplierCode: form.supplierCode.trim(),
        name: form.name.trim(),
        category: form.category,
        contactName: form.contactPerson.trim() || null,
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        taxNo: form.taxNo.trim() || null,
        paymentTermsDays: form.paymentTermsDays.trim()
          ? Number(form.paymentTermsDays)
          : null,
      };

      await api.post('/procurement/suppliers', payload, {
        headers: {
          'Idempotency-Key': crypto.randomUUID(),
        },
      });

      setMessage('Supplier created successfully. Redirecting...');
      router.push('/procurement/suppliers');
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : 'Could not save supplier. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Add New Supplier"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Suppliers', href: '/procurement/suppliers' },
          { label: 'Add Supplier' },
        ]}
        description="Enter the supplier information to create a new supplier record."
        actions={
          <Link href="/procurement/suppliers" className={styles.backLink}>
            <Icon name="arrowLeft" size={16} />
            Back to Suppliers
          </Link>
        }
      />

      <form onSubmit={handleSubmit} noValidate>
        <Card
          title="Supplier Information"
          subtitle="Provide the supplier's contact and business details."
        >
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="supplierCode">Supplier Code <span>*</span></label>
              <input
                id="supplierCode"
                value={form.supplierCode}
                onChange={(event) => updateField('supplierCode', event.target.value)}
                placeholder="e.g. SUP-009"
                aria-invalid={!!errors.supplierCode}
              />
              {errors.supplierCode && (
                <small className={styles.error}>{errors.supplierCode}</small>
              )}
              <small>Enter a unique supplier code.</small>
            </div>

            <div className={styles.field}>
              <label htmlFor="supplierName">Supplier Name <span>*</span></label>
              <input
                id="supplierName"
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
                placeholder="Enter supplier name"
                aria-invalid={!!errors.name}
              />
              {errors.name && <small className={styles.error}>{errors.name}</small>}
            </div>

            <div className={styles.field}>
              <label htmlFor="category">Supplier Category <span>*</span></label>
              <select
                id="category"
                value={form.category}
                onChange={(event) => updateField('category', event.target.value)}
                aria-invalid={!!errors.category}
              >
                <option value="">Select category</option>
                <option value="Timber">Timber</option>
                <option value="Raw Materials">Raw Materials</option>
                <option value="Hardware">Hardware</option>
                <option value="Packaging">Packaging</option>
                <option value="Equipment">Equipment</option>
                <option value="Other">Other</option>
              </select>
              {errors.category && (
                <small className={styles.error}>{errors.category}</small>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="contactPerson">Contact Person</label>
              <input
                id="contactPerson"
                value={form.contactPerson}
                onChange={(event) => updateField('contactPerson', event.target.value)}
                placeholder="Enter contact person's name"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="phone">Phone Number <span>*</span></label>
              <input
                id="phone"
                type="tel"
                value={form.phone}
                onChange={(event) => updateField('phone', event.target.value)}
                placeholder="Enter contact number"
                aria-invalid={!!errors.phone}
              />
              {errors.phone && <small className={styles.error}>{errors.phone}</small>}
            </div>

            <div className={styles.field}>
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(event) => updateField('email', event.target.value)}
                placeholder="example@supplier.com"
                aria-invalid={!!errors.email}
              />
              {errors.email && <small className={styles.error}>{errors.email}</small>}
            </div>

            <div className={styles.field}>
              <label htmlFor="taxNo">Tax Number</label>
              <input
                id="taxNo"
                value={form.taxNo}
                onChange={(event) => updateField('taxNo', event.target.value)}
                placeholder="Enter tax number"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="paymentTermsDays">Payment Terms (Days)</label>
              <input
                id="paymentTermsDays"
                type="number"
                min="0"
                step="1"
                value={form.paymentTermsDays}
                onChange={(event) => updateField('paymentTermsDays', event.target.value)}
                placeholder="e.g. 30"
                aria-invalid={!!errors.paymentTermsDays}
              />
              {errors.paymentTermsDays && (
                <small className={styles.error}>{errors.paymentTermsDays}</small>
              )}
            </div>

            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label htmlFor="address">Address</label>
              <textarea
                id="address"
                rows={3}
                value={form.address}
                onChange={(event) => updateField('address', event.target.value)}
                placeholder="Enter supplier address"
              />
            </div>
          </div>
        </Card>

        <div className={styles.notice} role="status">
          <Icon name="info" size={17} />
          New suppliers are created with Pending status and require management approval.
        </div>

        {message && (
          <div className={styles.notice} role="status">
            <Icon name="info" size={17} />
            {message}
          </div>
        )}

        <div className={styles.formActions}>
          <Link href="/procurement/suppliers" className={styles.cancelLink}>
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={saving}
            leftIcon={<Icon name="check" size={16} />}
          >
            {saving ? 'Saving...' : 'Save Supplier'}
          </Button>
        </div>
      </form>
    </div>
  );
}
