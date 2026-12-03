
'use client';

import { useState, type FormEvent } from 'react';

import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { TextField } from '@/shared/components/ui/TextField';
import { SelectField } from '@/shared/components/ui/SelectField';
import { Button } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language';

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
  const t = useT();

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
      setSaveError(t('fellingWorkOrders.form.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={true}
      title={
        item
          ? t('fellingWorkOrders.form.editTitle')
          : t('fellingWorkOrders.form.addTitle')
      }
      eyebrow={t('fellingWorkOrders.form.eyebrow')}
      description={t('fellingWorkOrders.form.description')}
      closeLabel={t('common.close')}
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>

          <Button type="submit" form="work-order-form" disabled={saving}>
            {saving
              ? t('common.saving')
              : item
                ? t('common.saveChanges')
                : t('common.save')}
          </Button>
        </>
      }
    >
      <form id="work-order-form" onSubmit={handleSubmit}>
        <FormSection title={t('fellingWorkOrders.form.sectionTitle')}>
          <TextField
            label={t('fellingWorkOrders.fields.scheduledDate')}
            type="date"
            value={scheduledDate}
            onChange={(event) => setScheduledDate(event.target.value)}
            error={errors.scheduledDate ? t(errors.scheduledDate) : undefined}
          />

          <TextField
            label={t('fellingWorkOrders.fields.site')}
            value={site}
            onChange={(event) => setSite(event.target.value)}
            error={errors.site ? t(errors.site) : undefined}
          />

          <TextField
            label={t('fellingWorkOrders.fields.assignedTeam')}
            value={assignedTeam}
            onChange={(event) => setAssignedTeam(event.target.value)}
            error={errors.assignedTeam ? t(errors.assignedTeam) : undefined}
          />

          <TextField
            label={t('fellingWorkOrders.fields.equipment')}
            value={equipment}
            onChange={(event) => setEquipment(event.target.value)}
            error={errors.equipment ? t(errors.equipment) : undefined}
            placeholder={t('fellingWorkOrders.fields.equipmentPlaceholder')}
          />

          <TextField
            label={t('fellingWorkOrders.fields.supervisor')}
            value={supervisor}
            onChange={(event) => setSupervisor(event.target.value)}
            error={errors.supervisor ? t(errors.supervisor) : undefined}
          />

          <SelectField
            label={t('fellingWorkOrders.fields.status')}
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
