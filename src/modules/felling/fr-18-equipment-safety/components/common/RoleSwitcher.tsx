'use client';

/** Mock-only role picker so each role in proposal §12 can be previewed until login (FR-01) exists. */
import { t } from '../../i18n/t';
import { FR18_ROLES, type Fr18Role } from '../../types/roles.types';

import { describedBy, fieldStyles, FormField } from './FormField';

export function RoleSwitcher({ role, onChange }: { role: Fr18Role; onChange: (role: Fr18Role) => void }) {
  const id = 'fr18-role-switcher';
  return (
    <FormField htmlFor={id} label={t('roles.label')} hint={t('roles.hint')}>
      <select
        id={id}
        className={fieldStyles.control}
        value={role}
        onChange={(event) => onChange(event.target.value as Fr18Role)}
        aria-describedby={describedBy(id, { hint: true })}
      >
        {FR18_ROLES.map((r) => (
          <option key={r} value={r}>
            {t(`roles.${r}`)}
          </option>
        ))}
      </select>
    </FormField>
  );
}
