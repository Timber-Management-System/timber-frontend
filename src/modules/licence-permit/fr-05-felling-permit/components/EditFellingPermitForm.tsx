
"use client";

import { AddFellingPermitForm } from "./AddFellingPermitForm";

import type {
  FellingPermit,
  FellingPermitFormData,
} from "../types/fellingPermit";

import type {
  PermitValidationErrors,
} from "../schemas/fellingPermitValidation";

interface EditFellingPermitFormProps {
  permit: FellingPermit;
  permits: FellingPermit[];
  saving: boolean;

  apiError?: string | null;
  apiValidationErrors?: PermitValidationErrors;
  onClearApiErrors?: () => void;

  onSave: (
    data: FellingPermitFormData
  ) => Promise<boolean>;

  onCancel: () => void;
}

export function EditFellingPermitForm({
  permit,
  permits,
  saving,

  apiError,
  apiValidationErrors,
  onClearApiErrors,

  onSave,
  onCancel,
}: EditFellingPermitFormProps) {
  return (
    <AddFellingPermitForm
      key={permit.id}
      initialPermit={permit}
      permits={permits}
      saving={saving}
      apiError={apiError}
      apiValidationErrors={apiValidationErrors}
      onClearApiErrors={onClearApiErrors}
      onSave={onSave}
      onCancel={onCancel}
    />
  );
}
