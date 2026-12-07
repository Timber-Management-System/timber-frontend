'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import type { OutputLine, ProductionOutput, WastageKey } from '../types';
import { validateOutput } from '../schemas/validateOutput';
import { tempYieldPercent, tempWastagePercent } from '../schemas/tempCalc';
import {
  MACHINES,
  getProductionOutput,
  saveDraft,
  saveOutput,
} from '../api/productionOutputApi';
import styles from './ProductionOutputForm.module.css';

const SPECIES = ['Teak', 'Mahogany', 'Jak', 'Pine'];
const GRADES = ['A', 'B', 'C'];

const WASTAGE_ROWS: { key: WastageKey; label: string }[] = [
  { key: 'sawdust', label: 'Sawdust / kerf' },
  { key: 'slabsEdgings', label: 'Slabs and edgings' },
  { key: 'trimmings', label: 'Trimmings and offcuts' },
  { key: 'defects', label: 'Defects (rot, voids)' },
];

const fmt = (n: number) => n.toFixed(3);

export function ProductionOutputForm({ orderId }: { orderId: string }) {
  const [data, setData] = useState<ProductionOutput | null>(null);
  const [notice, setNotice] = useState<string>('');
  const [saveError, setSaveError] = useState<string>('');

  useEffect(() => {
    getProductionOutput(orderId).then(setData);
  }, [orderId]);

  if (!data) return <p>Loading…</p>;

  const readOnly = data.status === 'saved';
  const input = data.inputLog.inputVolumeM3;
  const outputTotal = data.lines.reduce(
    (sum: number, l: OutputLine) => sum + l.volumeM3,
    0,
  );
  const hasLines = data.lines.length > 0;
  const errors = validateOutput(data);
  const hasProblem =
    !!errors.banner || !!errors.summary || errors.badLineIds.length > 0;
  const showResults = hasLines && !errors.banner;

  function update(next: ProductionOutput) {
    setData(next);
    setNotice('');
    setSaveError('');
  }

  function addLine() {
    if (!data) return;
    const line: OutputLine = {
      id: crypto.randomUUID(),
      species: data.inputLog.species,
      grade: 'A',
      size: '',
      pieces: 0,
      volumeM3: 0,
    };
    update({ ...data, lines: [...data.lines, line] });
  }

  function changeLine(id: string, patch: Partial<OutputLine>) {
    if (!data) return;
    update({
      ...data,
      lines: data.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    });
  }

  function removeLine(id: string) {
    if (!data) return;
    update({ ...data, lines: data.lines.filter((l) => l.id !== id) });
  }

  function changeWastage(
    key: WastageKey,
    patch: Partial<ProductionOutput['wastage'][WastageKey]>,
  ) {
    if (!data) return;
    update({
      ...data,
      wastage: { ...data.wastage, [key]: { ...data.wastage[key], ...patch } },
    });
  }

  async function onSaveDraft() {
    if (!data) return;
    setData(await saveDraft(data));
    setNotice('Draft saved.');
  }

  async function onSave() {
    if (!data) return;
    try {
      const saved = await saveOutput(data);
      const products = new Set(
        saved.lines.map((l: OutputLine) => `${l.species}-${l.grade}`),
      ).size;
      setData(saved);
      setNotice(`Output saved. Stock updated for ${products} timber products.`);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save.');
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>Record Output: {data.orderId}</h1>
        <span className={styles.badge}>{readOnly ? 'saved' : 'Draft'}</span>
      </div>

      {errors.banner && !readOnly && (
        <div className={styles.errorBanner}>Error: {errors.banner}</div>
      )}
      {saveError && <div className={styles.errorBanner}>{saveError}</div>}
      {notice && <div className={styles.okBanner}>{notice}</div>}

      <div className={styles.layout}>
        <div className={styles.main}>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>INPUT LOG (FROM FR-24/25, READ-ONLY)</h2>
            <div className={styles.infoGrid}>
              <div><span className={styles.label}>Log ID</span><strong className={styles.code}>{data.inputLog.logId}</strong></div>
              <div><span className={styles.label}>Species</span><strong>{data.inputLog.species}</strong></div>
              <div><span className={styles.label}>Input volume</span><strong>{fmt(input)} m³</strong></div>
              <div><span className={styles.label}>Method</span><strong>{data.inputLog.method === 'smalian' ? 'Smalian' : 'Huber'}</strong></div>
              <div><span className={styles.label}>Bark basis</span><strong>{data.inputLog.barkBasis === 'under-bark' ? 'Under-bark' : 'Over-bark'}</strong></div>
              <div>
                <span className={styles.label}>Machine (FR-27)</span>
                <select
                  aria-label="Machine (FR-27)"
                  className={styles.input}
                  value={data.machineId}
                  disabled={readOnly}
                  onChange={(e) => update({ ...data, machineId: e.target.value })}
                >
                  {MACHINES.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className={`${styles.card} ${!hasLines ? styles.cardFocus : ''}`}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>SAWN OUTPUT</h2>
              {!readOnly && (
                <Button variant="secondary" size="sm" leftIcon={<Icon name="plus" />} onClick={addLine}>
                  Add line
                </Button>
              )}
            </div>

            {!hasLines ? (
              <div className={styles.empty}>
                <strong>No output lines yet.</strong>
                <span>Add the first sawn output line for this log.</span>
                {!readOnly && (
                  <Button variant="secondary" size="sm" onClick={addLine}>
                    + Add output line
                  </Button>
                )}
              </div>
            ) : (
              <div className={styles.tableScroll}>
                <div className={`${styles.lineRow} ${styles.lineHead}`}>
                  <span>Species</span><span>Grade</span><span>Size (T×W×L)</span>
                  <span>Pieces</span><span>Volume m³</span><span />
                </div>
                {data.lines.map((l) => {
                  const bad = errors.badLineIds.includes(l.id) || (!!errors.banner && !readOnly);
                  return (
                    <div key={l.id} className={styles.lineRow}>
                      <select aria-label="Species" className={styles.input} value={l.species} disabled={readOnly}
                        onChange={(e) => changeLine(l.id, { species: e.target.value })}>
                        {SPECIES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                      <select aria-label="Grade" className={styles.input} value={l.grade} disabled={readOnly}
                        onChange={(e) => changeLine(l.id, { grade: e.target.value })}>
                        {GRADES.map((g) => <option key={g}>{g}</option>)}
                      </select>
                      <input aria-label="Size (T×W×L)" className={`${styles.input} ${bad ? styles.inputBad : ''}`} value={l.size}
                        placeholder="2×6×10 ft" disabled={readOnly}
                        onChange={(e) => changeLine(l.id, { size: e.target.value })} />
                      <input aria-label="Pieces" className={styles.input} type="number" min={0} value={l.pieces} disabled={readOnly}
                        onChange={(e) => changeLine(l.id, { pieces: Number(e.target.value) || 0 })} />
                      <input aria-label="Volume m³" className={`${styles.input} ${bad ? styles.inputBad : ''}`} type="number" min={0} step={0.001}
                        value={l.volumeM3} disabled={readOnly}
                        onChange={(e) => changeLine(l.id, { volumeM3: Number(e.target.value) || 0 })} />
                      {!readOnly ? (
                        <button type="button" className={styles.remove} aria-label="Remove line"
                          onClick={() => removeLine(l.id)}>×</button>
                      ) : <span />}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>WASTAGE</h2>
            {WASTAGE_ROWS.map((row) => (
              <div key={row.key} className={styles.wasteRow}>
                <span className={styles.wasteLabel}>{row.label}</span>
                <input aria-label={`${row.label} (m³)`} className={styles.input} type="number" min={0} step={0.001}
                  value={data.wastage[row.key].volumeM3} disabled={readOnly}
                  onChange={(e) => changeWastage(row.key, { volumeM3: Number(e.target.value) || 0 })} />
                <label className={styles.check}>
                  <input type="checkbox" checked={data.wastage[row.key].isByProduct} disabled={readOnly}
                    onChange={(e) => changeWastage(row.key, { isByProduct: e.target.checked })} />
                  By-product (sold or kept)
                </label>
              </div>
            ))}
          </section>
        </div>

        <aside className={styles.side}>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>SUMMARY (AUTO)</h2>
            <div className={styles.label}>Input</div>
            <strong>{fmt(input)} m³</strong>
            <div className={styles.label}>Output</div>
            <strong>{fmt(outputTotal)} m³</strong>
            <div className={styles.results}>
              <div>
                <div className={styles.label}>Yield</div>
                <div className={styles.big}>{showResults ? `${tempYieldPercent(input, outputTotal).toFixed(1)}%` : '—'}</div>
              </div>
              <div>
                <div className={styles.label}>Wastage</div>
                <div className={styles.big}>{showResults ? `${tempWastagePercent(input, outputTotal).toFixed(1)}%` : '—'}</div>
              </div>
            </div>
            {!hasLines ? (
              <p className={styles.hint}>Checks appear once output and wastage are entered.</p>
            ) : errors.summary ? (
              <p className={styles.checkBad}>{errors.summary}</p>
            ) : (
              <p className={styles.checkOk}>
                Yield + Wastage = 100%. Wastage lines are equal to Input − Output.
              </p>
            )}
          </section>

          <section className={styles.card}>
            {readOnly ? (
              <>
                <Button variant="secondary" disabled>Request correction (logged)</Button>
                <Button variant="secondary" onClick={() => window.history.back()}>Back to order</Button>
              </>
            ) : (
              <>
                <Button onClick={onSave} disabled={!hasLines || hasProblem}>Save</Button>
                <Button variant="secondary" onClick={onSaveDraft}>Save draft</Button>
                <Button variant="secondary" onClick={() => window.history.back()}>Cancel</Button>
              </>
            )}
          </section>
          <p className={styles.rules}>
            Rules: BR-13 one volume method, BR-14 same unit (m³), BR-15 same bark basis, BR-09 corrections are logged.
          </p>
        </aside>
      </div>
    </div>
  );
}