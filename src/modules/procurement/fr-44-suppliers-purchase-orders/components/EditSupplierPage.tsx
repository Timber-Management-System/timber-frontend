'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { api } from '@/shared/lib/api-client';
import styles from './AddSupplierPage.module.css';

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
};

type SupplierForm = {
  name: string;
  category: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  taxNo: string;
  paymentTermsDays: string;
};

export function EditSupplierPage() {
  const params = useParams<{ supplierId: string }>();
  const router = useRouter();
  const supplierId = params.supplierId;

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [form, setForm] = useState<SupplierForm>({
    name: '',
    category: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    taxNo: '',
    paymentTermsDays: '',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function loadSupplier() {
      try {
        setLoading(true);
        setMessage('');

        const response = await api.get<Supplier>(
          `/procurement/suppliers/${supplierId}`,
        );

        if (!active) return;

        setSupplier(response);
        setForm({
          name: response.name ?? '',
          category: response.category ?? '',
          contactPerson: response.contactName ?? '',
          phone: response.phone ?? '',
          email: response.email ?? '',
          address: response.address ?? '',
          taxNo: response.taxNo ?? '',
          paymentTermsDays:
            response.paymentTermsDays === null
              ? ''
              : String(response.paymentTermsDays),
        });
      } catch (err) {
        if (!active) return;
        setMessage(
          err instanceof Error
            ? err.message
            : 'Could not load supplier details.',
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    if (supplierId) {
      void loadSupplier();
    }

    return () => {
      active = false;
    };
  }, [supplierId]);

  function updateField(field: keyof SupplierForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setMessage('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supplier || supplier.status !== 'PENDING') return;

    const nextErrors: Record<string, string> = {};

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
      nextErrors.paymentTermsDays =
        'Payment terms must be zero or a positive whole number.';
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    try {
      setSaving(true);
      setMessage('');

      const payload = {
        supplierCode: supplier.supplierCode,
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
        rating: supplier.rating,
        blockReason: supplier.blockReason,
        version: supplier.version,
      };

      await api.put(
        `/procurement/suppliers/${supplier.id}`,
        payload,
      );

      setMessage('Supplier updated successfully. Redirecting...');
      router.push(`/procurement/suppliers/${supplier.id}`);
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : 'Could not update supplier. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className={styles.page}>
        <Card>
          <p>Loading supplier details...</p>
        </Card>
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className={styles.page}>
        <Card>
          <h2>Supplier Not Found</h2>
          <p>{message || 'The requested supplier could not be found.'}</p>
          <Link href="/procurement/suppliers">Back to Suppliers</Link>
        </Card>
      </div>
    );
  }

  const canEdit = supplier.status === 'PENDING';

  return (
    <div className={styles.page}>
      <PageHeader
        title="Edit Supplier"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Suppliers', href: '/procurement/suppliers' },
          {
            label: supplier.supplierCode,
            href: `/procurement/suppliers/${supplier.id}`,
          },
          { label: 'Edit Supplier' },
        ]}
        description="Update the supplier's contact and business information."
        actions={
          <Link
            href={`/procurement/suppliers/${supplier.id}`}
            className={styles.backLink}
          >
            <Icon name="arrowLeft" size={16} />
            Back to Supplier Details
          </Link>
        }
      />

      {!canEdit && (
        <div className={styles.notice} role="status">
          <Icon name="info" size={17} />
          This supplier has {supplier.status} status. Only Pending suppliers
          can be edited.
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <Card
          title="Supplier Information"
          subtitle="Update the supplier's contact and business details."
        >
          <fieldset disabled={!canEdit || saving} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label htmlFor="supplierCode">Supplier Code</label>
                <input
                  id="supplierCode"
                  value={supplier.supplierCode}
                  readOnly
                  className={styles.readOnly}
                />
                <small>Supplier code cannot be changed.</small>
              </div>

              <div className={styles.field}>
                <label htmlFor="supplierName">
                  Supplier Name <span>*</span>
                </label>
                <input
                  id="supplierName"
                  value={form.name}
                  onChange={(event) => updateField('name', event.target.value)}
                  placeholder="Enter supplier name"
                  aria-invalid={!!errors.name}
                />
                {errors.name && (
                  <small className={styles.error}>{errors.name}</small>
                )}
              </div>

              <div className={styles.field}>
                <label htmlFor="category">
                  Supplier Category <span>*</span>
                </label>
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
                <label htmlFor="phone">
                  Phone Number <span>*</span>
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(event) => updateField('phone', event.target.value)}
                  placeholder="Enter contact number"
                  aria-invalid={!!errors.phone}
                />
                {errors.phone && (
                  <small className={styles.error}>{errors.phone}</small>
                )}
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
                {errors.email && (
                  <small className={styles.error}>{errors.email}</small>
                )}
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
                  <small className={styles.error}>
                    {errors.paymentTermsDays}
                  </small>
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
          </fieldset>
        </Card>

        {message && (
          <div className={styles.notice} role="status">
            <Icon name="info" size={17} />
            {message}
          </div>
        )}

        <div className={styles.formActions}>
          <Link
            href={`/procurement/suppliers/${supplier.id}`}
            className={styles.cancelLink}
          >
            Cancel
          </Link>

          {canEdit && (
            <Button
              type="submit"
              disabled={saving}
              leftIcon={<Icon name="check" size={16} />}
            >
              {saving ? 'Updating...' : 'Update Supplier'}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
