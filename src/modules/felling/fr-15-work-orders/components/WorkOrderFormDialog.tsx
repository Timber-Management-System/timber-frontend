'use client';

/**
 * FR-15 · New / edit work order popup: which lot, when, which felling team, who coordinates it,
 * and the equipment. The lot's permit (FR-05) and location are copied from FR-10 on save.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { useT } from '@/web-requirements/wr-08-multi-language';

import {
  createWorkOrder,
  getWorkOrderFormOptions,
  updateWorkOrder,
  workOrderSaveError,
  type WorkOrderFormOptions,
} from '../api/work-orders.api';
import { toFormValues, toInput, validateWorkOrder, type WorkOrderErrors } from '../schemas/work-orders.schema';
import type { FellingWorkOrder, WorkOrderFormValues } from '../types/work-orders.types';

import styles from './WorkOrders.module.css';

const FORM_ID = 'work-order-form';

export function WorkOrderFormDialog({
  order,
  initialSiteLotId,
  onClose,
  onSaved,
}: {
  /** The order to edit; leave out for a new one. */
  order?: FellingWorkOrder;
  /** Pre-selects the lot (e.g. opened from FR-10). */
  initialSiteLotId?: string;
  onClose: () => void;
  onSaved: (order: FellingWorkOrder, created: boolean) => void;
}) {
  const t = useT();
  const { user } = useSession();
  const me = user?.fullName ?? '';
  const today = companyToday();
  const [values, setValues] = useState<WorkOrderFormValues>(() => {
    const start = toFormValues(order ?? null, today, me);
    return initialSiteLotId && !order ? { ...start, siteLotId: initialSiteLotId } : start;
  });
  const [errors, setErrors] = useState<WorkOrderErrors>({});
  const [options, setOptions] = useState<WorkOrderFormOptions>({
    lots: [],
    teams: [],
    coordinators: [],
    equipment: [],
  });
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const { coordinators, equipment } = options;

  useEffect(() => {
    let cancelled = false;
    getWorkOrderFormOptions()
      .then((o) => {
        if (cancelled) return;
        setOptions(o);
        // The signed-in user is the default only when the server lets them coordinate (an administrator may not).
        if (!order) {
          setValues((v) => (o.coordinators.includes(v.coordinator) ? v : { ...v, coordinator: '' }));
        }
      })
      .catch(() => {
        if (!cancelled) setFailed('common.loadError');
      });
    return () => {
      cancelled = true;
    };
  }, [order]);

  // Keep the saved coordinator in the list even if that person has since left the role.
  const saved = order?.coordinator;
  const coordinatorOptions = useMemo(() => {
    const names = saved && !coordinators.includes(saved) ? [saved, ...coordinators] : coordinators;
    return names.map((n) => ({ value: n, label: n }));
  }, [coordinators, saved]);

  // An order being edited keeps its lot and team in the lists even if they have since closed or gone inactive.
  const lotOptions = options.lots.map((l) => ({ value: l.id, label: l.label }));
  if (order && !options.lots.some((l) => l.id === order.siteLotId)) {
    lotOptions.push({ value: order.siteLotId, label: order.siteLot });
  }
  const teamOptions = options.teams.map((x) => ({ value: x.id, label: x.name }));
  if (order && !options.teams.some((x) => x.id === order.teamId)) {
    teamOptions.push({ value: order.teamId, label: order.teamName });
  }
  const site = options.lots.find((s) => s.id === values.siteLotId);
  const team = options.teams.find((x) => x.id === values.teamId);
  const err = (key: keyof WorkOrderFormValues) => (errors[key] ? t(errors[key]!) : undefined);
  const set = <K extends keyof WorkOrderFormValues>(key: K, value: WorkOrderFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const toggleEquipment = (item: string, on: boolean) =>
    set('equipment', on ? [...values.equipment, item] : values.equipment.filter((e) => e !== item));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validateWorkOrder(values, today, !order);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setFailed(null);
    try {
      const input = toInput(values);
      const saved = order
        ? await updateWorkOrder(order.id, input, me, order.version)
        : await createWorkOrder(input, me);
      onSaved(saved, !order);
      onClose();
    } catch (error) {
      const { fields, message } = workOrderSaveError(error);
      setErrors(fields);
      setFailed(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('workOrders.module')}
      title={order ? t('workOrders.form.editTitle', { id: order.workOrderId }) : t('workOrders.form.newTitle')}
      description={t('workOrders.form.description')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} disabled={saving}>
          {saving ? t('common.saving') : order ? t('common.saveChanges') : t('workOrders.form.save')}
        </Button>
      }
    >
      <form id={FORM_ID} className={styles.form} onSubmit={onSubmit} noValidate>
        {failed && <Callout tone="crit">{t(failed)}</Callout>}
        <FormSection number="01" title={t('workOrders.section.where')}>
          <SelectField
            label={t('workOrders.field.siteLot')}
            value={values.siteLotId}
            onChange={(e) => set('siteLotId', e.target.value)}
            placeholder={t('common.select')}
            options={lotOptions}
            error={err('siteLotId')}
            hint={
              site
                ? site.ready
                  ? t('workOrders.form.permitHint', { permit: site.permitId || '-' })
                  : t('workOrders.form.permitNotReady', { permit: site.permitId || '-' })
                : undefined
            }
            required
          />
          <TextField
            label={t('workOrders.field.scheduledDate')}
            type="date"
            value={values.scheduledDate}
            min={order ? undefined : today}
            onChange={(e) => set('scheduledDate', e.target.value)}
            error={err('scheduledDate')}
            required
          />
        </FormSection>
        <FormSection number="02" title={t('workOrders.section.who')}>
          <SelectField
            label={t('workOrders.field.team')}
            value={values.teamId}
            onChange={(e) => set('teamId', e.target.value)}
            placeholder={t('common.select')}
            options={teamOptions}
            error={err('teamId')}
            hint={team ? t('workOrders.form.teamHint', { leader: team.leader, members: team.members }) : undefined}
            required
          />
          <SelectField
            label={t('workOrders.field.coordinator')}
            value={values.coordinator}
            onChange={(e) => set('coordinator', e.target.value)}
            placeholder={t('common.select')}
            options={coordinatorOptions}
            error={err('coordinator')}
            hint={t('workOrders.form.coordinatorHint')}
            required
          />
          <TextField
            label={t('workOrders.field.targetTrees')}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={values.targetTrees}
            onChange={(e) => set('targetTrees', e.target.value)}
            error={err('targetTrees')}
            required
          />
        </FormSection>
        <FormSection number="03" title={t('workOrders.section.equipment')}>
          <FullWidth>
            <fieldset className={styles.checks} aria-describedby={errors.equipment ? 'wo-equipment-error' : undefined}>
              <legend className="sr-only">{t('workOrders.field.equipment')}</legend>
              {equipment.map((item) => (
                <Checkbox
                  key={item}
                  label={t(`workOrders.equipment.${item}`)}
                  checked={values.equipment.includes(item)}
                  onChange={(e) => toggleEquipment(item, e.target.checked)}
                />
              ))}
            </fieldset>
            {errors.equipment && (
              <p id="wo-equipment-error" className={styles.fieldError} role="alert">
                {t(errors.equipment)}
              </p>
            )}
          </FullWidth>
          <FullWidth>
            <TextAreaField
              label={t('workOrders.field.notes')}
              value={values.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder={t('workOrders.form.notesHint')}
              rows={3}
            />
          </FullWidth>
        </FormSection>
        {!order && <p className={styles.addedBy}>{t('workOrders.form.addedBy', { name: me })}</p>}
      </form>
    </Dialog>
  );
}
