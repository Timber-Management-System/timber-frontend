'use client';

import { useState, type FormEvent } from 'react';

import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { TextField } from '@/shared/components/ui/TextField';
import { SelectField } from '@/shared/components/ui/SelectField';
import { Button } from '@/shared/components/ui/Button';

import type {
  FellingWorkOrder,
  FellingWorkOrderCreateInput,
} from '../types/work-orders.types';
import { validateWorkOrder } from '../schemas/work-orders.schema';

interface WorkOrderFormDialogProps {
  item?: FellingWorkOrder;
  onClose: () => void;
  onSaved: (data: FellingWorkOrderCreateInput) => Promise<void>;
}

export function WorkOrderFormDialog({
  item,
  onClose,
  onSaved,
}: WorkOrderFormDialogProps) {
  const [scheduledDate, setScheduledDate] = useState(item?.scheduledDate ?? '');
  const [site, setSite] = useState(item?.site ?? '');
  const [assignedTeam, setAssignedTeam] = useState(item?.assignedTeam ?? '');
  const [equipment, setEquipment] = useState(item?.equipment.join(', ') ?? '');
  const [supervisor, setSupervisor] = useState(item?.supervisor ?? '');
  const [status, setStatus] = useState(item?.status ?? 'Planned');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const data: FellingWorkOrderCreateInput = {
      scheduledDate,
      site,
      assignedTeam,
      equipment: equipment
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
      supervisor,
      status,
    };

    const validationErrors = validateWorkOrder(data);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) return;

    try {
      setSaving(true);
      setSaveError('');
      await onSaved(data);
      onClose();
    } catch {
      setSaveError('Unable to save work order. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
    open={true}
      title={item ? 'Edit Felling Work Order' : 'Add Felling Work Order'}
      eyebrow="Felling Management"
      description="Enter the work order details below."
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="work-order-form" disabled={saving}>
            {saving ? 'Saving...' : item ? 'Update Work Order' : 'Save Work Order'}
          </Button>
        </>
      }
    >
      <form id="work-order-form" onSubmit={handleSubmit}>
        <FormSection title="Work Order Information">
          <TextField
            label="Scheduled Date"
            type="date"
            value={scheduledDate}
            onChange={(event) => setScheduledDate(event.target.value)}
            error={errors.scheduledDate}
          />

          <TextField
            label="Site"
            value={site}
            onChange={(event) => setSite(event.target.value)}
            error={errors.site}
          />

          <TextField
            label="Assigned Team"
            value={assignedTeam}
            onChange={(event) => setAssignedTeam(event.target.value)}
            error={errors.assignedTeam}
          />

          <TextField
            label="Equipment"
            value={equipment}
            onChange={(event) => setEquipment(event.target.value)}
            error={errors.equipment}
            placeholder="Enter equipment separated by commas"
          />

          <TextField
            label="Supervisor"
            value={supervisor}
            onChange={(event) => setSupervisor(event.target.value)}
            error={errors.supervisor}
          />

          <SelectField
            label="Status"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as FellingWorkOrder['status'])
            }
            options={[
              { label: 'Planned', value: 'Planned' },
              { label: 'In Progress', value: 'In Progress' },
              { label: 'Completed', value: 'Completed' },
            ]}
          />
        </FormSection>

        {saveError && (
          <p role="alert" className="text-sm text-red-600">
            {saveError}
          </p>
        )}
      </form>
    </Dialog>
  );
}