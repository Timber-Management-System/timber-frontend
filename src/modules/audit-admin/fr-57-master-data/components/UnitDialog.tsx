'use client';

/** Add or edit a unit (S-12.8). The code and type cannot change afterwards. */
import { useState } from 'react';

import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { saveUnit } from '../api/lists.api';
import { UNIT_TYPES, type Unit, type UnitType } from '../types/lists.types';

import { ListDialog } from './ListDialog';

export function UnitDialog({
  unit,
  onClose,
  onSaved,
}: {
  unit?: Unit;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const t = useT();
  const [code, setCode] = useState(unit?.code ?? '');
  const [name, setName] = useState(unit?.name ?? '');
  const [symbol, setSymbol] = useState(unit?.symbol ?? '');
  const [unitType, setUnitType] = useState<UnitType>(unit?.unitType ?? 'VOLUME');
  const [factor, setFactor] = useState(unit?.factor === undefined ? '' : String(unit.factor));
  const [defaultFor, setDefaultFor] = useState(unit?.defaultFor ?? '');
  const [errors, setErrors] = useState<Partial<Record<'code' | 'name' | 'symbol' | 'factor', string>>>({});
  const counted = unitType === 'COUNT';

  const validate = () => {
    const found: typeof errors = {};
    if (!/^[A-Za-z0-9]{1,8}$/.test(code.trim())) found.code = t('masterData.units.codeError');
    if (!name.trim()) found.name = t('validation.required');
    if (!symbol.trim()) found.symbol = t('validation.required');
    if (!counted && !(Number(factor) > 0)) found.factor = t('masterData.lists.positive');
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  return (
    <ListDialog
      title={unit ? t('masterData.lists.editTitle', { name: unit.name }) : t('masterData.units.add')}
      submitLabel={t(unit ? 'common.saveChanges' : 'masterData.units.add')}
      validate={validate}
      save={async () => {
        await saveUnit(
          {
            code: code.trim(),
            name: name.trim(),
            symbol: symbol.trim(),
            unitType,
            factor: counted ? undefined : Number(factor),
            defaultFor: defaultFor.trim(),
            version: unit?.version,
          },
          unit?.id,
        );
        onSaved(name.trim());
      }}
      onDuplicate={(text) => setErrors({ code: text })}
      onClose={onClose}
    >
      <TextField
        label={t('masterData.lists.code')}
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        error={errors.code}
        maxLength={8}
        disabled={Boolean(unit)}
        required
        autoFocus={!unit}
      />
      <TextField
        label={t('masterData.units.col.unit')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name}
        maxLength={60}
        required
      />
      <TextField
        label={t('masterData.units.col.symbol')}
        value={symbol}
        onChange={(e) => setSymbol(e.target.value)}
        error={errors.symbol}
        maxLength={12}
        required
      />
      <SelectField
        label={t('masterData.units.col.type')}
        value={unitType}
        onChange={(e) => setUnitType(e.target.value as UnitType)}
        options={UNIT_TYPES.map((v) => ({ value: v, label: t(`masterData.units.types.${v}`) }))}
        disabled={Boolean(unit)}
        required
      />
      {!counted && (
        <TextField
          label={t('masterData.units.col.conversion')}
          hint={t('masterData.units.factorHint', { base: unitType === 'VOLUME' ? 'm³' : 'm' })}
          type="number"
          step="any"
          min="0"
          value={factor}
          onChange={(e) => setFactor(e.target.value)}
          error={errors.factor}
          disabled={unit?.base}
          required
        />
      )}
      <TextField
        label={t('masterData.units.col.defaultFor')}
        value={defaultFor}
        onChange={(e) => setDefaultFor(e.target.value)}
        maxLength={120}
      />
    </ListDialog>
  );
}
