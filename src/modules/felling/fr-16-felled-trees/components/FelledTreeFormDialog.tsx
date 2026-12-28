'use client';

/**
 * FR-16 · Record / correct a felled tree.
 *   - Pick the work order (optional, fills the lot, team and coordinator), the lot and the tree.
 *     Only trees approved in FR-12 are offered; protected species never are (BR-02).
 *   - Measured length and diameter give the volume (Huber); the form shows what it takes from the
 *     permit quota (FR-06, BR-01) before saving.
 *   - A correction keeps the tree and lot, and needs a reason (BR-09).
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';

import {
  listCoordinators,
  listTeams,
  listWorkOrders,
  type FellingTeam,
  type FellingWorkOrder,
} from '@/modules/felling/fr-15-work-orders';
import { listQuotaPermits, type QuotaPermit } from '@/modules/licence-permit/fr-06-quota-tracking';
import { listAllSiteLots, siteLotName, type SiteLot } from '@/modules/site-tree/fr-10-site-lot';
import type { SurveyTree } from '@/modules/site-tree/fr-11-tree-survey';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { correctFelledTree, createFelledTree, FelledTreeError, listFellableTrees } from '../api/felled-trees.api';
import {
  REASON_MIN,
  stemVolume,
  suggestedLogs,
  toFormValues,
  toInput,
  validateFelledTree,
  type FelledTreeErrors,
} from '../schemas/felled-trees.schema';
import type { FelledTree, FelledTreeFormValues } from '../types/felled-trees.types';

import styles from './FelledTrees.module.css';
import { m3 } from './status';

const FORM_ID = 'felled-tree-form';

export function FelledTreeFormDialog({
  record,
  initialWorkOrderId,
  onClose,
  onSaved,
}: {
  /** The record to correct; leave out to record a new felled tree. */
  record?: FelledTree;
  /** Pre-fills the work order (opened from FR-15). */
  initialWorkOrderId?: string;
  onClose: () => void;
  onSaved: (record: FelledTree, created: boolean) => void;
}) {
  const t = useT();
  const { user } = useSession();
  const me = user?.fullName ?? '';
  const today = companyToday();
  const correcting = Boolean(record);

  const [values, setValues] = useState<FelledTreeFormValues>(() => ({
    ...toFormValues(record ?? null, today),
    ...(record ? {} : { coordinator: me }),
  }));
  const [errors, setErrors] = useState<FelledTreeErrors>({});
  const [sites, setSites] = useState<SiteLot[]>([]);
  const [orders, setOrders] = useState<FellingWorkOrder[]>([]);
  const [coordinators, setCoordinators] = useState<string[]>([]);
  const [teams, setTeams] = useState<FellingTeam[]>([]);
  const [permits, setPermits] = useState<QuotaPermit[]>([]);
  const [trees, setTrees] = useState<{ siteLotId: string; list: SurveyTree[] } | null>(null);
  const [logsTouched, setLogsTouched] = useState(correcting);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');

  const set = <K extends keyof FelledTreeFormValues>(key: K, value: FelledTreeFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function applyWorkOrder(id: string, list: FellingWorkOrder[]) {
    const order = list.find((o) => o.id === id);
    setValues((v) => ({
      ...v,
      workOrderId: id,
      ...(order && !correcting
        ? { siteLotId: order.siteLotId, teamId: order.teamId, coordinator: order.coordinator, treeRecordId: '' }
        : {}),
    }));
  }

  // Reference lists: lots (FR-10), work orders (FR-15), coordinators, permit quotas (FR-06).
  useEffect(() => {
    let cancelled = false;
    Promise.all([listAllSiteLots(), listWorkOrders(), listCoordinators(), listQuotaPermits(), listTeams()])
      .then(([siteList, orderList, people, quota, teamList]) => {
        if (cancelled) return;
        setSites(siteList);
        setOrders(orderList);
        setCoordinators(people);
        setTeams(teamList);
        setPermits(quota);
        // The signed-in user is the default only when the server lets them coordinate (an administrator may not).
        if (!record) setValues((v) => (people.includes(v.coordinator) ? v : { ...v, coordinator: '' }));
        if (initialWorkOrderId && !record) applyWorkOrder(initialWorkOrderId, orderList);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // Runs once when the popup opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Trees that can still be felled on the chosen lot.
  useEffect(() => {
    if (!values.siteLotId || correcting) return;
    let cancelled = false;
    listFellableTrees(values.siteLotId)
      .then((list) => {
        if (!cancelled) setTrees({ siteLotId: values.siteLotId, list });
      })
      .catch(() => {
        if (!cancelled) setTrees({ siteLotId: values.siteLotId, list: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [values.siteLotId, correcting]);

  const treeList = trees?.siteLotId === values.siteLotId ? trees.list : [];
  const tree = treeList.find((x) => x.id === values.treeRecordId);
  const site = sites.find((s) => s.id === values.siteLotId);
  const permitId = record?.permitId ?? site?.permit ?? '';
  const permit = permits.find((p) => p.id === permitId || p.reference === permitId);
  const team = teams.find((x) => x.id === values.teamId);

  const length = Number(values.actualLength);
  const diameter = Number(values.actualDiameter);
  const volume = stemVolume(length, diameter);
  // A correction only takes the extra volume; a new record takes all of it.
  const needed = Math.max(0, Math.round((volume - (record?.volumeM3 ?? 0)) * 1000) / 1000);
  const left = permit ? Math.round((permit.allocatedM3 - permit.usedM3) * 1000) / 1000 : null;
  const overQuota = left !== null && needed > left;

  const openOrders = useMemo(
    () => orders.filter((o) => o.status === 'IN_PROGRESS' || o.status === 'PLANNED' || o.id === values.workOrderId),
    [orders, values.workOrderId],
  );
  const coordinatorOptions = useMemo(() => {
    const names =
      values.coordinator && !coordinators.includes(values.coordinator)
        ? [values.coordinator, ...coordinators]
        : coordinators;
    return names.map((n) => ({ value: n, label: n }));
  }, [coordinators, values.coordinator]);

  const err = (key: keyof FelledTreeFormValues) => (errors[key] ? t(errors[key]!, { min: REASON_MIN }) : undefined);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validateFelledTree(values, today, correcting);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setFailure('');
    try {
      const input = toInput(values);
      const saved = record
        ? await correctFelledTree(record.id, input, values.reason, me)
        : await createFelledTree(input, me);
      onSaved(saved, !record);
      onClose();
    } catch (error) {
      if (error instanceof FelledTreeError && error.code === 'QUOTA' && error.quota) {
        const q = error.quota;
        setFailure(
          `${t(`quota.failure.${q.code}`)}${q.availableM3 !== undefined ? ` ${t('felledTrees.quota.leftNow', { volume: m3(q.availableM3) })}` : ''}`,
        );
      } else if (error instanceof FelledTreeError) {
        setFailure(t(`felledTrees.failure.${error.code}`));
      } else {
        setFailure(t('common.saveError'));
      }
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
      eyebrow={t('felledTrees.module')}
      title={record ? t('felledTrees.form.correctTitle', { id: record.recordId }) : t('felledTrees.form.newTitle')}
      description={record ? t('felledTrees.form.correctDescription') : t('felledTrees.form.description')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} disabled={saving}>
          {saving ? t('common.saving') : record ? t('felledTrees.form.saveCorrection') : t('felledTrees.form.save')}
        </Button>
      }
    >
      <form id={FORM_ID} className={styles.form} onSubmit={onSubmit} noValidate>
        <div className={styles.alert}>{failure && <Callout tone="crit">{failure}</Callout>}</div>

        <FormSection number="01" title={t('felledTrees.section.tree')}>
          <SelectField
            label={t('felledTrees.field.workOrder')}
            value={values.workOrderId}
            onChange={(e) => applyWorkOrder(e.target.value, orders)}
            placeholder={t('felledTrees.form.noWorkOrder')}
            options={openOrders.map((o) => ({ value: o.id, label: `${o.workOrderId} · ${o.siteLot}` }))}
            hint={t('felledTrees.form.workOrderHint')}
            disabled={correcting}
          />
          <SelectField
            label={t('felledTrees.field.siteLot')}
            value={values.siteLotId}
            onChange={(e) => {
              set('siteLotId', e.target.value);
              set('treeRecordId', '');
            }}
            placeholder={t('common.select')}
            options={sites.map((s) => ({ value: s.id, label: siteLotName(s) }))}
            error={err('siteLotId')}
            hint={permitId ? t('felledTrees.form.permitHint', { permit: permitId }) : undefined}
            disabled={correcting}
            required
          />
          <FullWidth>
            {correcting && record ? (
              <TextField
                label={t('felledTrees.field.tree')}
                value={`${record.treeId} · ${record.species}`}
                readOnly
                hint={t('felledTrees.form.treeLocked')}
              />
            ) : (
              <SelectField
                label={t('felledTrees.field.tree')}
                value={values.treeRecordId}
                onChange={(e) => set('treeRecordId', e.target.value)}
                placeholder={
                  !values.siteLotId
                    ? t('felledTrees.form.pickLotFirst')
                    : treeList.length === 0
                      ? t('felledTrees.form.noTrees')
                      : t('common.select')
                }
                options={treeList.map((x) => ({
                  value: x.id,
                  label: t('felledTrees.form.treeOption', {
                    id: x.treeId,
                    species: x.species,
                    girth: x.girth,
                    height: x.height,
                  }),
                }))}
                error={err('treeRecordId')}
                hint={t('felledTrees.form.treeHint')}
                disabled={!values.siteLotId}
                required
              />
            )}
          </FullWidth>
          {tree && (
            <FullWidth>
              <p className={styles.treeFacts}>
                {t('felledTrees.form.surveyed', {
                  species: tree.species,
                  volume: m3(tree.volume),
                  by: tree.surveyedBy,
                })}
              </p>
            </FullWidth>
          )}
        </FormSection>

        <FormSection number="02" title={t('felledTrees.section.who')}>
          <TextField
            label={t('felledTrees.field.fellingDate')}
            type="date"
            value={values.fellingDate}
            max={today}
            onChange={(e) => set('fellingDate', e.target.value)}
            error={err('fellingDate')}
            required
          />
          <SelectField
            label={t('felledTrees.field.team')}
            value={values.teamId}
            onChange={(e) => set('teamId', e.target.value)}
            placeholder={t('common.select')}
            options={teams.map((x) => ({ value: x.id, label: x.name }))}
            error={err('teamId')}
            hint={team ? t('workOrders.form.teamHint', { leader: team.leader, members: team.members }) : undefined}
            required
          />
          <SelectField
            label={t('felledTrees.field.coordinator')}
            value={values.coordinator}
            onChange={(e) => set('coordinator', e.target.value)}
            placeholder={t('common.select')}
            options={coordinatorOptions}
            error={err('coordinator')}
            hint={t('workOrders.form.coordinatorHint')}
            required
          />
        </FormSection>

        <FormSection number="03" title={t('felledTrees.section.measure')}>
          <TextField
            label={t('felledTrees.field.length')}
            type="number"
            inputMode="decimal"
            min={0}
            step={0.1}
            value={values.actualLength}
            onChange={(e) => {
              set('actualLength', e.target.value);
              if (!logsTouched) set('logCount', String(suggestedLogs(Number(e.target.value))));
            }}
            error={err('actualLength')}
            required
          />
          <TextField
            label={t('felledTrees.field.diameter')}
            type="number"
            inputMode="decimal"
            min={0}
            step={1}
            value={values.actualDiameter}
            onChange={(e) => set('actualDiameter', e.target.value)}
            error={err('actualDiameter')}
            hint={t('felledTrees.form.diameterHint')}
            required
          />
          <TextField
            label={t('felledTrees.field.logs')}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={values.logCount}
            onChange={(e) => {
              setLogsTouched(true);
              set('logCount', e.target.value);
            }}
            error={err('logCount')}
            hint={t('felledTrees.form.logsHint')}
            required
          />
          <FullWidth>
            <div
              className={[styles.volume, overQuota ? styles.volumeCrit : ''].join(' ')}
              aria-live="polite"
              role="status"
            >
              <span className={styles.volumeValue}>{t('felledTrees.form.volume', { volume: m3(volume) })}</span>
              <span>
                {!permitId
                  ? t('felledTrees.form.quotaPickLot')
                  : left === null
                    ? t('felledTrees.form.quotaUnknown', { permit: permitId })
                    : overQuota
                      ? t('felledTrees.form.quotaShort', { needed: m3(needed), permit: permitId, left: m3(left) })
                      : t(correcting ? 'felledTrees.form.quotaExtra' : 'felledTrees.form.quotaUses', {
                          needed: m3(needed),
                          permit: permitId,
                          left: m3(left),
                        })}
              </span>
            </div>
          </FullWidth>
          <FullWidth>
            <TextAreaField
              label={t('felledTrees.field.remarks')}
              value={values.remarks}
              onChange={(e) => set('remarks', e.target.value)}
              rows={2}
            />
          </FullWidth>
          {correcting && (
            <FullWidth>
              <TextAreaField
                label={t('felledTrees.field.reason')}
                value={values.reason}
                onChange={(e) => set('reason', e.target.value)}
                error={err('reason')}
                hint={t('felledTrees.form.reasonHint', { min: REASON_MIN })}
                rows={2}
                required
              />
            </FullWidth>
          )}
        </FormSection>
        {!record && <p className={styles.addedBy}>{t('felledTrees.form.recordedBy', { name: me })}</p>}
      </form>
    </Dialog>
  );
}
