'use client';

/** Add or edit a standard size (S-22.5). A by-product has no dimensions. */
import { useEffect, useState } from 'react';

import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { listUnits, saveProductSize } from '../api/lists.api';
import { volumeM3 } from '../api/size-volume';
import { listSpecies } from '../api/species.api';
import { SIZE_CATEGORIES, type ProductSize, type Unit } from '../types/lists.types';
import type { Species } from '../types/species.types';

import { ListDialog } from './ListDialog';

const DIMENSIONS = ['thickness', 'width', 'length'] as const;
type Errors = Partial<Record<'code' | 'product' | (typeof DIMENSIONS)[number], string>>;

export function ProductSizeDialog({
  size,
  onClose,
  onSaved,
}: {
  size?: ProductSize;
  onClose: () => void;
  onSaved: (code: string) => void;
}) {
  const t = useT();
  const [code, setCode] = useState(size?.code ?? '');
  const [product, setProduct] = useState(size?.product ?? '');
  const [category, setCategory] = useState<ProductSize['category']>(size?.category ?? 'SAWN');
  const [speciesName, setSpeciesName] = useState(size?.species ?? '');
  const [measures, setMeasures] = useState({
    thickness: size?.thicknessMm ? String(size.thicknessMm) : '',
    width: size?.widthMm ? String(size.widthMm) : '',
    length: size?.lengthMm ? String(size.lengthMm) : '',
  });
  const [unitCode, setUnitCode] = useState(size?.unitCode ?? 'M3');
  const [units, setUnits] = useState<Unit[]>([]);
  const [species, setSpecies] = useState<Species[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const sawn = category === 'SAWN';

  useEffect(() => {
    listUnits()
      .then((all) => setUnits(all.filter((u) => u.active)))
      .catch(() => undefined);
    listSpecies()
      .then(setSpecies)
      .catch(() => undefined);
  }, []);

  // A deactivated species stays selectable on a size that already has it.
  const choices = species.filter((s) => s.active || s.nameEn === size?.species);
  const speciesId =
    species.find((s) => s.nameEn === speciesName)?.id ?? (speciesName === size?.species ? size?.speciesId : undefined);

  const number = (text: string) => (sawn && text ? Number(text) : undefined);
  const volume = volumeM3(number(measures.thickness), number(measures.width), number(measures.length));

  const validate = () => {
    const found: Errors = {};
    if (!/^[A-Za-z0-9_-]{2,20}$/.test(code.trim())) found.code = t('masterData.products.codeError');
    if (!product.trim()) found.product = t('validation.required');
    if (sawn) {
      for (const d of DIMENSIONS) {
        const value = Number(measures[d]);
        if (!Number.isInteger(value) || value <= 0) found[d] = t('masterData.lists.positive');
      }
    }
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  return (
    <ListDialog
      title={size ? t('masterData.lists.editTitle', { name: size.code }) : t('masterData.products.add')}
      submitLabel={t(size ? 'common.saveChanges' : 'masterData.products.add')}
      validate={validate}
      save={async () => {
        await saveProductSize(
          {
            code: code.trim(),
            product: product.trim(),
            category,
            speciesId: speciesName ? speciesId : undefined,
            thicknessMm: number(measures.thickness),
            widthMm: number(measures.width),
            lengthMm: number(measures.length),
            unitCode,
            version: size?.version,
          },
          size?.id,
          speciesName || undefined,
        );
        onSaved(code.trim());
      }}
      onDuplicate={(text) => setErrors({ code: text })}
      onClose={onClose}
    >
      <TextField
        label={t('masterData.lists.code')}
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        error={errors.code}
        maxLength={20}
        disabled={Boolean(size)}
        required
        autoFocus={!size}
      />
      <TextField
        label={t('masterData.products.col.product')}
        value={product}
        onChange={(e) => setProduct(e.target.value)}
        error={errors.product}
        maxLength={60}
        required
      />
      <SelectField
        label={t('masterData.products.category')}
        value={category}
        onChange={(e) => setCategory(e.target.value as ProductSize['category'])}
        options={SIZE_CATEGORIES.map((v) => ({ value: v, label: t(`masterData.products.categories.${v}`) }))}
        required
      />
      <SelectField
        label={t('masterData.products.species')}
        value={speciesName}
        onChange={(e) => setSpeciesName(e.target.value)}
        options={[
          { value: '', label: t('masterData.products.everySpecies') },
          ...choices.map((s) => ({ value: s.nameEn, label: s.nameEn })),
        ]}
      />
      {sawn &&
        DIMENSIONS.map((d) => (
          <TextField
            key={d}
            label={t(`masterData.products.col.${d}`)}
            type="number"
            min="1"
            step="1"
            value={measures[d]}
            onChange={(e) => setMeasures({ ...measures, [d]: e.target.value })}
            error={errors[d]}
            required
          />
        ))}
      <SelectField
        label={t('masterData.products.col.unit')}
        value={unitCode}
        onChange={(e) => setUnitCode(e.target.value)}
        options={units.map((u) => ({ value: u.code, label: `${u.name} (${u.symbol})` }))}
        hint={volume === undefined ? undefined : t('masterData.products.volumeHint', { volume: volume.toFixed(4) })}
        required
      />
    </ListDialog>
  );
}
