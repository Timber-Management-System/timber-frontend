'use client';

/**
 * FR-26 · Record production output for a processing order (FR-25): the sawn lines and the wastage.
 * The input volume comes from the order's FR-24 logs. Yield and wastage are worked out by BR-14
 * (they always add up to 100 %, output never above input), in m³ on one bark basis (BR-15).
 * A saved output is re-opened with a reason, never edited silently (BR-09).
 * The chosen order is in the address (?order=…), so links and the Back button work.
 */
import { useEffect, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import {
  getProductionOutput,
  listMachines,
  listOutputOrders,
  reopenOutput,
  saveDraft,
  saveOutput,
  startOrder,
} from '../api/productionOutputApi';
import { hasErrors, outputResults, outputTotal, validateOutput } from '../schemas/validateOutput';
import type { Message, OutputLine, OutputOrder, ProductionOutput, WastageKey } from '../types';

import styles from './ProductionOutputForm.module.css';

const SPECIES = ['Teak', 'Mahogany', 'Jak', 'Hora', 'Pine'];
const GRADES = ['A', 'B', 'C'];
const WASTAGE_KEYS: WastageKey[] = ['sawdust', 'slabsEdgings', 'trimmings', 'defects'];
const REASON_MIN = 10;

const fmt = (n: number) => n.toFixed(3);

export function ProductionOutputForm() {
  const t = useT();
  const locale = useLocale();
  const { user } = useSession();
  const canUpdate = usePermission('production', 'U');
  const canCreate = usePermission('production', 'C');
  const canEdit = canUpdate || canCreate;
  const [orderId, setOrderId] = useUrlParam('order');
  const [orders, setOrders] = useState<OutputOrder[] | null>(null);
  const [data, setData] = useState<ProductionOutput | null>(null);
  const [notice, setNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const [reopening, setReopening] = useState(false);
  const [machines, setMachines] = useState<{ id: string; name: string }[]>([]);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let active = true;
    listOutputOrders()
      .then((list) => active && setOrders(list))
      .catch(() => active && setOrders([]));
    listMachines()
      .then((list) => active && setMachines(list))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Open the order in the address, or the newest one.
  const order = orders?.find((o) => o.orderId === orderId) ?? orders?.[0];
  useEffect(() => {
    if (!order) return;
    let active = true;
    getProductionOutput(order).then((d) => {
      if (!active) return;
      setData(d);
      setNotice('');
      setSaveError('');
    });
    return () => {
      active = false;
    };
  }, [order]);

  const say = (m?: Message) => (m ? t(m.key, m.values ?? {}) : '');

  if (orders === null || (order && !data)) {
    return (
      <PageBody>
        <p className={styles.hint}>{t('common.loading')}</p>
      </PageBody>
    );
  }

  const orderPicker = (
    <SelectField
      label={t('productionOutput.order')}
      value={order?.orderId ?? ''}
      onChange={(e) => setOrderId(e.target.value, { replace: true })}
      options={orders.map((o) => ({
        value: o.orderId,
        label: t('productionOutput.orderOption', {
          id: o.orderNo,
          date: formatDate(o.date, locale),
          logs: o.logIds.length,
        }),
      }))}
    />
  );

  if (!order || !data) {
    return (
      <PageBody>
        <PageHeader title={t('productionOutput.title')} description={t('productionOutput.description')} />
        <Callout tone="info">{t('productionOutput.noOrders')}</Callout>
      </PageBody>
    );
  }

  const readOnly = data.status === 'saved' || !canEdit;
  const input = data.inputLog.inputVolumeM3;
  const total = outputTotal(data);
  const hasLines = data.lines.length > 0;
  const errors = validateOutput(data);
  const problem = hasErrors(errors);
  const showResults = hasLines && !errors.banner;
  const results = outputResults(data);
  const me = user?.fullName ?? '';

  function update(next: ProductionOutput) {
    setData(next);
    setNotice('');
    setSaveError('');
  }

  function addLine() {
    if (!data) return;
    const line: OutputLine = {
      id: crypto.randomUUID(),
      species: data.inputLog.species.split(', ')[0] || SPECIES[0],
      grade: 'A',
      size: '',
      pieces: 0,
      volumeM3: 0,
    };
    update({ ...data, lines: [...data.lines, line] });
  }

  const changeLine = (id: string, patch: Partial<OutputLine>) =>
    data && update({ ...data, lines: data.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) });

  const removeLine = (id: string) => data && update({ ...data, lines: data.lines.filter((l) => l.id !== id) });

  const changeWastage = (key: WastageKey, patch: Partial<ProductionOutput['wastage'][WastageKey]>) =>
    data && update({ ...data, wastage: { ...data.wastage, [key]: { ...data.wastage[key], ...patch } } });

  const failed = (e: unknown) =>
    setSaveError(e instanceof ApiError && e.serverMessage ? e.serverMessage : t('productionOutput.error.save'));

  async function onSaveDraft() {
    if (!data) return;
    try {
      setData(await saveDraft(data));
      setSaveError('');
      setNotice(t('productionOutput.done.draft'));
    } catch (e) {
      failed(e);
    }
  }

  async function onStart() {
    if (!order) return;
    setStarting(true);
    setSaveError('');
    try {
      await startOrder(order);
      setOrders(await listOutputOrders());
      setNotice(t('productionOutput.done.started'));
    } catch (e) {
      failed(e);
    } finally {
      setStarting(false);
    }
  }

  async function onSave() {
    if (!data) return;
    try {
      const saved = await saveOutput(data, me);
      const products = new Set(saved.lines.map((l) => `${l.species}-${l.grade}`)).size;
      setData(saved);
      setSaveError('');
      setNotice(t('productionOutput.done.saved', { count: products }));
    } catch (e) {
      failed(e);
    }
  }

  const species = [...new Set([...SPECIES, ...data.inputLog.species.split(', ').filter(Boolean)])];

  return (
    <PageBody>
      <PageHeader
        title={t('productionOutput.titleFor', { id: order.orderNo })}
        description={t('productionOutput.description')}
        actions={
          <Badge tone={data.status === 'saved' ? 'ok' : 'neutral'}>{t(`productionOutput.status.${data.status}`)}</Badge>
        }
      />

      <div className={styles.picker}>{orderPicker}</div>

      {errors.banner && !readOnly && <Callout tone="crit">{say(errors.banner)}</Callout>}
      {saveError && <Callout tone="crit">{saveError}</Callout>}
      {!USE_MOCK_API && canEdit && (order.status === 'DRAFT' || order.status === 'NOT_STARTED') && (
        <Callout tone="warn">
          {t('productionOutput.notStarted')}{' '}
          <Button size="sm" variant="secondary" onClick={onStart} loading={starting}>
            {t('productionOutput.start')}
          </Button>
        </Callout>
      )}
      <div aria-live="polite">{notice && <Callout tone="ok">{notice}</Callout>}</div>

      <div className={styles.layout}>
        <div className={styles.main}>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>{t('productionOutput.input.title')}</h2>
            <div className={styles.infoGrid}>
              <div>
                <span className={styles.label}>{t('productionOutput.input.logs')}</span>
                <strong className={styles.code}>{data.inputLog.logIds.join(', ')}</strong>
              </div>
              <div>
                <span className={styles.label}>{t('productionOutput.input.species')}</span>
                <strong>{data.inputLog.species}</strong>
              </div>
              <div>
                <span className={styles.label}>{t('productionOutput.input.volume')}</span>
                <strong>{fmt(input)} m³</strong>
              </div>
              <div>
                <span className={styles.label}>{t('productionOutput.input.method')}</span>
                <strong>{t(`productionOutput.method.${data.inputLog.method}`)}</strong>
              </div>
              <div>
                <span className={styles.label}>{t('productionOutput.input.bark')}</span>
                <strong>{t(`productionOutput.bark.${data.inputLog.barkBasis}`)}</strong>
              </div>
              <div>
                <span className={styles.label}>{t('productionOutput.input.operator')}</span>
                <strong>{`${order.operator} · ${order.location}`}</strong>
              </div>
              <div>
                <label className={styles.label} htmlFor="fr26-machine">
                  {t('productionOutput.input.machine')}
                </label>
                <select
                  id="fr26-machine"
                  className={styles.input}
                  value={data.machineId}
                  disabled={readOnly}
                  onChange={(e) => update({ ...data, machineId: e.target.value })}
                >
                  {!data.machineId && <option value="">{t('common.select')}</option>}
                  {machines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className={`${styles.card} ${!hasLines ? styles.cardFocus : ''}`}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>{t('productionOutput.lines.title')}</h2>
              {!readOnly && (
                <Button variant="secondary" size="sm" leftIcon={<Icon name="plus" />} onClick={addLine}>
                  {t('productionOutput.lines.add')}
                </Button>
              )}
            </div>

            {!hasLines ? (
              <div className={styles.empty}>
                <strong>{t('productionOutput.lines.empty')}</strong>
                <span>{t('productionOutput.lines.emptyHint')}</span>
              </div>
            ) : (
              <div className={styles.tableScroll}>
                <div className={`${styles.lineRow} ${styles.lineHead}`} aria-hidden="true">
                  <span>{t('productionOutput.lines.species')}</span>
                  <span>{t('productionOutput.lines.grade')}</span>
                  <span>{t('productionOutput.lines.size')}</span>
                  <span>{t('productionOutput.lines.pieces')}</span>
                  <span>{t('productionOutput.lines.volume')}</span>
                  <span />
                </div>
                {data.lines.map((l, i) => {
                  const bad = errors.badLineIds.includes(l.id) || (!!errors.banner && !readOnly);
                  const n = i + 1;
                  return (
                    <div key={l.id} className={styles.lineRow}>
                      <select
                        aria-label={t('productionOutput.lines.speciesN', { n })}
                        className={styles.input}
                        value={l.species}
                        disabled={readOnly}
                        onChange={(e) => changeLine(l.id, { species: e.target.value })}
                      >
                        {species.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                      <select
                        aria-label={t('productionOutput.lines.gradeN', { n })}
                        className={styles.input}
                        value={l.grade}
                        disabled={readOnly}
                        onChange={(e) => changeLine(l.id, { grade: e.target.value })}
                      >
                        {GRADES.map((g) => (
                          <option key={g}>{g}</option>
                        ))}
                      </select>
                      <input
                        aria-label={t('productionOutput.lines.sizeN', { n })}
                        className={`${styles.input} ${bad ? styles.inputBad : ''}`}
                        value={l.size}
                        placeholder={t('productionOutput.lines.sizePlaceholder')}
                        disabled={readOnly}
                        onChange={(e) => changeLine(l.id, { size: e.target.value })}
                      />
                      <input
                        aria-label={t('productionOutput.lines.piecesN', { n })}
                        className={styles.input}
                        type="number"
                        min={0}
                        value={l.pieces}
                        disabled={readOnly}
                        onChange={(e) => changeLine(l.id, { pieces: Number(e.target.value) || 0 })}
                      />
                      <input
                        aria-label={t('productionOutput.lines.volumeN', { n })}
                        className={`${styles.input} ${bad ? styles.inputBad : ''}`}
                        type="number"
                        min={0}
                        step={0.001}
                        value={l.volumeM3}
                        disabled={readOnly}
                        onChange={(e) => changeLine(l.id, { volumeM3: Number(e.target.value) || 0 })}
                      />
                      {!readOnly ? (
                        <button
                          type="button"
                          className={styles.remove}
                          aria-label={t('productionOutput.lines.remove', { n })}
                          onClick={() => removeLine(l.id)}
                        >
                          <Icon name="close" size={16} />
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>{t('productionOutput.wastage.title')}</h2>
            {WASTAGE_KEYS.map((key) => {
              const label = t(`productionOutput.wastage.${key}`);
              return (
                <div key={key} className={styles.wasteRow}>
                  <span className={styles.wasteLabel}>{label}</span>
                  <input
                    aria-label={t('productionOutput.wastage.volumeOf', { name: label })}
                    className={styles.input}
                    type="number"
                    min={0}
                    step={0.001}
                    value={data.wastage[key].volumeM3}
                    disabled={readOnly}
                    onChange={(e) => changeWastage(key, { volumeM3: Number(e.target.value) || 0 })}
                  />
                  <label className={styles.check}>
                    <input
                      type="checkbox"
                      checked={data.wastage[key].isByProduct}
                      disabled={readOnly}
                      onChange={(e) => changeWastage(key, { isByProduct: e.target.checked })}
                    />
                    {t('productionOutput.wastage.byProduct')}
                  </label>
                </div>
              );
            })}
          </section>
        </div>

        <aside className={styles.side}>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>{t('productionOutput.summary.title')}</h2>
            <div className={styles.label}>{t('productionOutput.summary.input')}</div>
            <strong>{fmt(input)} m³</strong>
            <div className={styles.label}>{t('productionOutput.summary.output')}</div>
            <strong>{fmt(total)} m³</strong>
            <div className={styles.results}>
              <div>
                <div className={styles.label}>{t('productionOutput.summary.yield')}</div>
                <div className={styles.big}>{showResults ? `${results.yieldPercent.toFixed(1)}%` : '-'}</div>
              </div>
              <div>
                <div className={styles.label}>{t('productionOutput.summary.wastage')}</div>
                <div className={styles.big}>{showResults ? `${results.wastagePercent.toFixed(1)}%` : '-'}</div>
              </div>
            </div>
            {!hasLines ? (
              <p className={styles.hint}>{t('productionOutput.summary.waiting')}</p>
            ) : errors.summary ? (
              <p className={styles.checkBad}>{say(errors.summary)}</p>
            ) : errors.banner ? (
              <p className={styles.checkBad}>{say(errors.banner)}</p>
            ) : (
              <p className={styles.checkOk}>{t('productionOutput.summary.ok', { wastage: fmt(results.wastageM3) })}</p>
            )}
          </section>

          {canEdit && (
            <section className={styles.card}>
              {data.status === 'saved' ? (
                <Button variant="secondary" leftIcon={<Icon name="edit" />} onClick={() => setReopening(true)}>
                  {t('productionOutput.reopen')}
                </Button>
              ) : (
                <>
                  <Button onClick={onSave} disabled={!hasLines || problem}>
                    {t('productionOutput.save')}
                  </Button>
                  <Button variant="secondary" onClick={onSaveDraft}>
                    {t('productionOutput.saveDraft')}
                  </Button>
                </>
              )}
            </section>
          )}

          {data.history.length > 0 && (
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>{t('productionOutput.history')}</h2>
              <ol className={styles.history}>
                {[...data.history].reverse().map((e, i) => (
                  <li key={`${e.at}-${i}`}>
                    <span>{t(`productionOutput.action.${e.action}`, { name: e.by })}</span>
                    {e.note && <span className={styles.hint}>{e.note}</span>}
                    <time dateTime={e.at} className={styles.hint}>
                      {formatDateTime(e.at, locale)}
                    </time>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <p className={styles.rules}>{t('productionOutput.rules')}</p>
        </aside>
      </div>

      <ConfirmDialog
        open={reopening}
        onClose={() => setReopening(false)}
        onConfirm={async (reason) => {
          if (reason.trim().length < REASON_MIN) throw new Error('REASON');
          try {
            setData(await reopenOutput(data, reason, me));
            setSaveError('');
            setNotice(t('productionOutput.done.reopened', { id: order.orderNo }));
          } catch (e) {
            failed(e);
          }
        }}
        title={t('productionOutput.confirmReopen.title', { id: order.orderNo })}
        description={t('productionOutput.confirmReopen.text')}
        confirmLabel={t('productionOutput.reopen')}
        reason={{
          label: t('productionOutput.reason'),
          required: true,
          hint: t('productionOutput.reasonHint', { min: REASON_MIN }),
        }}
        errorText={t('productionOutput.reasonHint', { min: REASON_MIN })}
      />
    </PageBody>
  );
}
