'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { useTransportPermits } from '@/modules/licence-permit/fr-08-transport-permit';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { ApiError } from '@/shared/lib/api-client';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { useTripForm } from '../hooks/useTripForm';
import { useFr20T } from '../i18n/messages';
import {
  evaluateDispatchChecks,
  isLicenceValid,
  sumVolume,
  validateTripForm,
  type TripFormErrors,
  type TripSubmitMode,
} from '../schemas/trip.schema';
import type { PermitOption, TripFormInput } from '../types/trip.types';

import styles from './TripCreatePage.module.css';

export function TripCreatePage() {
  const t = useFr20T();
  const locale = useLocale();
  const router = useRouter();
  const canCreate = usePermission('transport', 'C');
  const { options, loading, error, submit } = useTripForm();
  const { items: permitItems } = useTransportPermits();
  const today = companyToday();

  const [vehicleId, setVehicleId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [departure, setDeparture] = useState(`${today}T07:00`);
  const [originSite, setOriginSite] = useState('');
  const [destinationMill, setDestinationMill] = useState('');
  const [permitRef, setPermitRef] = useState('');
  const [logIds, setLogIds] = useState<string[]>([]);

  const [scanOpen, setScanOpen] = useState(false);
  const [scanValue, setScanValue] = useState('');
  const [scanError, setScanError] = useState<string | null>(null);

  const [errors, setErrors] = useState<TripFormErrors>({});
  const [busy, setBusy] = useState<TripSubmitMode | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  // BR-04: only active transport permits are offered. Expiry is checked below.
  const permits = useMemo<PermitOption[]>(
    () =>
      permitItems
        .filter((p) => p.status === 'ACTIVE')
        .map((p) => ({
          permitId: p.permitId,
          status: p.status,
          expiryDate: p.expiryDate,
          label: t('fr20.option.permit', { id: p.permitId, date: formatDate(p.expiryDate, locale) }),
        })),
    [permitItems, t, locale],
  );

  const vehicle = options?.vehicles.find((v) => v.id === vehicleId);
  const driver = options?.drivers.find((d) => d.id === driverId);
  const permit = permits.find((p) => p.permitId === permitRef);
  const availableLogs = useMemo(() => options?.availableLogs ?? [], [options]);

  const selectedLogs = useMemo(
    () =>
      logIds
        .map((id) => availableLogs.find((l) => l.logId === id))
        .filter((l): l is NonNullable<typeof l> => Boolean(l)),
    [logIds, availableLogs],
  );
  const checks = evaluateDispatchChecks({ permit, driver, vehicle, logs: selectedLogs, today });

  function clearError(field: keyof TripFormInput) {
    if (errors[field]) setErrors({ ...errors, [field]: undefined });
  }

  function addLog(rawId: string): boolean {
    const id = rawId.trim().toLowerCase();
    const found = availableLogs.find((l) => l.logId.toLowerCase() === id);
    if (!found) {
      setScanError(t('fr20.load.notFound'));
      return false;
    }
    if (logIds.includes(found.logId)) {
      setScanError(t('fr20.load.alreadyAdded'));
      return false;
    }
    setScanError(null);
    setLogIds((prev) => [...prev, found.logId]);
    clearError('logIds');
    return true;
  }

  function handleScanAdd() {
    if (addLog(scanValue)) setScanValue('');
  }

  async function handleSubmit(mode: TripSubmitMode) {
    const payload: TripFormInput = { vehicleId, driverId, departure, originSite, destinationMill, permitRef, logIds };
    const nextErrors = validateTripForm(payload, mode);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    if (mode === 'DISPATCH' && !checks.allPassed) return; // BR-04: the button is disabled too

    setBusy(mode);
    setFailed(null);
    try {
      await submit(payload, mode === 'DISPATCH');
      router.push('/transport/trips');
    } catch (err) {
      setFailed(failureText(err));
      setBusy(null);
    }
  }

  /** The server's reason when it refused (it repeats every check), else the general save error. */
  function failureText(err: unknown): string {
    if (!(err instanceof ApiError)) return t('common.saveError');
    const body = err.body as { details?: { logIds?: unknown; reasons?: unknown } } | undefined;
    const details = body?.details ?? {};
    switch (err.code) {
      case 'LOG_UNAVAILABLE':
        return t('fr20.failure.LOG_UNAVAILABLE', {
          logs: Array.isArray(details.logIds) ? details.logIds.join(', ') : '',
        });
      case 'DISPATCH_CHECKS_FAILED':
        return t('fr20.failure.DISPATCH_CHECKS_FAILED', {
          reason: Array.isArray(details.reasons) ? details.reasons.join('; ') : (err.serverMessage ?? ''),
        });
      case 'VEHICLE_OR_DRIVER_NOT_FOUND':
      case 'UNKNOWN_SITE':
      case 'PERMIT_NOT_FOUND':
        return t(`fr20.failure.${err.code}`);
      default:
        return err.serverMessage || t('common.saveError');
    }
  }

  const checkRows = [
    { ok: checks.permitValid, label: t('fr20.checks.permit') },
    { ok: checks.licenceValid, label: t('fr20.checks.licence') },
    { ok: checks.serviceUpToDate, label: t('fr20.checks.service') },
    { ok: checks.logsPermitted, label: t('fr20.checks.logs') },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('dashboard.home'), href: '/dashboard' },
          { label: t('fr20.breadcrumb.transport') },
          { label: t('fr20.breadcrumb.trips'), href: '/transport/trips' },
          { label: t('fr20.breadcrumb.new') },
        ]}
        title={t('fr20.new.title')}
        actions={
          <div className={styles.headerActions}>
            <Link href="/transport/trips" className={buttonClassName({ variant: 'ghost' })}>
              {t('fr20.new.cancel')}
            </Link>
            <Button
              variant="secondary"
              loading={busy === 'SAVE'}
              disabled={!canCreate || busy !== null || !options}
              onClick={() => handleSubmit('SAVE')}
            >
              {t('fr20.new.save')}
            </Button>
            <Button
              loading={busy === 'DISPATCH'}
              disabled={!canCreate || busy !== null || !options || !checks.allPassed}
              onClick={() => handleSubmit('DISPATCH')}
            >
              {t('fr20.new.dispatch')}
            </Button>
          </div>
        }
      />

      {!canCreate && <Callout tone="warn">{t('fr20.new.noAccess')}</Callout>}
      {error ? <Callout tone="crit">{t('common.loadError')}</Callout> : null}
      {failed && <Callout tone="crit">{failed}</Callout>}

      {loading || !options ? (
        <p className={styles.subText}>{t('common.loading')}</p>
      ) : (
        <div className={styles.layout}>
          <div className={styles.column}>
            <Card title={t('fr20.details.title')}>
              <div className={styles.formGrid}>
                <TextField
                  label={t('fr20.field.tripNo')}
                  value={t('fr20.field.tripNoAuto', { code: options.nextTripCode })}
                  readOnly
                />
                <SelectField
                  label={t('fr20.field.vehicle')}
                  placeholder={t('fr20.field.select')}
                  value={vehicleId}
                  onChange={(e) => {
                    setVehicleId(e.target.value);
                    clearError('vehicleId');
                  }}
                  options={options.vehicles.map((v) => ({
                    value: v.id,
                    label: t(v.serviceUpToDate ? 'fr20.option.vehicle' : 'fr20.option.vehicleService', {
                      reg: v.regNo,
                      tons: v.capacityTons ?? '-',
                    }),
                  }))}
                  error={errors.vehicleId ? t(errors.vehicleId) : undefined}
                  required
                />
                <SelectField
                  label={t('fr20.field.driver')}
                  placeholder={t('fr20.field.select')}
                  value={driverId}
                  onChange={(e) => {
                    setDriverId(e.target.value);
                    clearError('driverId');
                  }}
                  options={options.drivers.map((d) => ({
                    value: d.id,
                    label: t(isLicenceValid(d, today) ? 'fr20.option.driverValid' : 'fr20.option.driverExpired', {
                      name: d.fullName,
                    }),
                  }))}
                  error={errors.driverId ? t(errors.driverId) : undefined}
                  required
                />
                <TextField
                  label={t('fr20.field.departure')}
                  type="datetime-local"
                  value={departure}
                  onChange={(e) => {
                    setDeparture(e.target.value);
                    clearError('departure');
                  }}
                  error={errors.departure ? t(errors.departure) : undefined}
                  required
                />
                <SelectField
                  label={t('fr20.field.origin')}
                  placeholder={t('fr20.field.select')}
                  value={originSite}
                  onChange={(e) => {
                    setOriginSite(e.target.value);
                    clearError('originSite');
                  }}
                  options={options.origins.map((o) => ({ value: o, label: o }))}
                  error={errors.originSite ? t(errors.originSite) : undefined}
                  required
                />
                <SelectField
                  label={t('fr20.field.destination')}
                  placeholder={t('fr20.field.select')}
                  value={destinationMill}
                  onChange={(e) => {
                    setDestinationMill(e.target.value);
                    clearError('destinationMill');
                  }}
                  options={options.destinations.map((d) => ({ value: d, label: d }))}
                  error={errors.destinationMill ? t(errors.destinationMill) : undefined}
                  required
                />
                <SelectField
                  label={t('fr20.field.permit')}
                  placeholder={t('fr20.field.select')}
                  value={permitRef}
                  onChange={(e) => {
                    setPermitRef(e.target.value);
                    clearError('permitRef');
                  }}
                  options={permits.map((p) => ({ value: p.permitId, label: p.label }))}
                  hint={permits.length === 0 ? t('fr20.noPermits') : undefined}
                  error={errors.permitRef ? t(errors.permitRef) : undefined}
                />
                <TextField
                  label={t('fr20.field.deliveryNote')}
                  value={t('fr20.field.deliveryNoteAuto', { no: options.nextDeliveryNoteNo })}
                  readOnly
                />
              </div>
            </Card>

            <Card title={t('fr20.logs.title')} subtitle={t('fr20.logs.hint')} flush>
              {selectedLogs.length === 0 ? (
                <p className={styles.emptyRow}>{errors.logIds ? t(errors.logIds) : t('fr20.logs.empty')}</p>
              ) : (
                <DataTable caption={t('fr20.logs.title')} minWidth={640} pageSize={false}>
                  <thead>
                    <tr>
                      <th scope="col">{t('fr20.logs.col.logId')}</th>
                      <th scope="col">{t('fr20.logs.col.tree')}</th>
                      <th scope="col">{t('fr20.logs.col.permit')}</th>
                      <th scope="col">{t('fr20.logs.col.species')}</th>
                      <th scope="col" className={tableStyles.num}>
                        {t('fr20.logs.col.volume')}
                      </th>
                      <th scope="col" className={tableStyles.actions} aria-label={t('fr20.col.actions')} />
                    </tr>
                  </thead>
                  <tbody>
                    {selectedLogs.map((l) => (
                      <tr key={l.logId}>
                        <td className={tableStyles.mono}>{l.logId}</td>
                        <td className={tableStyles.mono}>{l.treeId}</td>
                        <td className={tableStyles.mono}>
                          {l.fellingPermitRef}
                          {!l.fellingPermitValid && (
                            <div className={styles.warnText}>{t('fr20.logs.invalidPermit')}</div>
                          )}
                        </td>
                        <td>{l.species}</td>
                        <td className={tableStyles.num}>{l.volumeM3.toFixed(3)}</td>
                        <td className={tableStyles.actions}>
                          <Button
                            iconOnly
                            size="sm"
                            variant="ghost"
                            aria-label={t('fr20.logs.remove', { id: l.logId })}
                            onClick={() => setLogIds((prev) => prev.filter((x) => x !== l.logId))}
                          >
                            <Icon name="close" size={14} />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              )}
              <p className={styles.tableFoot}>
                {t('fr20.logs.total', { count: selectedLogs.length, volume: sumVolume(selectedLogs).toFixed(3) })}
              </p>
            </Card>
          </div>

          <div className={styles.column}>
            <Card title={t('fr20.load.title')}>
              <div className={styles.scanBlock}>
                <div className={styles.scanner}>
                  <div>
                    <strong>{t('fr20.load.scanner')}</strong>
                    <div className={styles.subText}>{t('fr20.load.scannerPending')}</div>
                  </div>
                </div>
                <Button variant="secondary" fullWidth onClick={() => setScanOpen((open) => !open)}>
                  {t('fr20.load.scanButton')}
                </Button>
                {scanOpen && (
                  <div className={styles.scanRow}>
                    <TextField
                      label={t('fr20.load.typeLabel')}
                      value={scanValue}
                      onChange={(e) => {
                        setScanValue(e.target.value);
                        setScanError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleScanAdd();
                        }
                      }}
                    />
                    <Button onClick={handleScanAdd}>{t('fr20.load.add')}</Button>
                  </div>
                )}
                {scanError && (
                  <p className={styles.inlineError} role="alert">
                    {scanError}
                  </p>
                )}
                <SelectField
                  label={t('fr20.load.fromList')}
                  placeholder={t('fr20.field.select')}
                  value=""
                  onChange={(e) => {
                    if (e.target.value) addLog(e.target.value);
                  }}
                  options={availableLogs
                    .filter((l) => !logIds.includes(l.logId))
                    .map((l) => ({
                      value: l.logId,
                      label: `${l.logId} · ${l.species} · ${l.volumeM3.toFixed(3)} m³`,
                    }))}
                />
              </div>
            </Card>

            <Card title={t('fr20.checks.title')}>
              <ul className={styles.checks}>
                {checkRows.map((c) => (
                  <li key={c.label} className={styles.check}>
                    <span className={c.ok ? styles.checkOk : styles.checkFail}>
                      <Icon name={c.ok ? 'check' : 'close'} size={16} />
                    </span>
                    {c.label}
                  </li>
                ))}
              </ul>
              <p className={styles.note}>{t('fr20.checks.note')}</p>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
