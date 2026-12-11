'use client';

/**
 * Popup state for a workflow record tab (equipment usage, labour records):
 *   form     New (record = null) / Edit popup. Remounted via `session` on every open so it starts fresh.
 *   viewing  the record shown in the View popup (always the latest copy from `records`)
 *   confirm  approve / return / void confirmation
 * Opening is guarded by the §12 permissions, not only by hiding buttons.
 */
import { useState } from 'react';

import type { ConfirmKind } from '../components/common/WorkflowConfirmDialog';
import type { WorkflowAction } from '../components/common/WorkflowParts';
import { canCreate, canEditRecord } from '../permissions/fr18-permissions';
import type { Fr18Access } from '../types/user.types';
import type { WorkflowRecord } from '../types/workflow.types';

interface WorkflowActions {
  submit: (id: string) => Promise<unknown>;
  approve: (id: string) => Promise<unknown>;
  returnForCorrection: (id: string, note: string) => Promise<unknown>;
  voidRecord: (id: string, reason: string) => Promise<unknown>;
}

export function useWorkflowDialogs<T extends WorkflowRecord>(
  access: Fr18Access,
  records: T[],
  actions: WorkflowActions,
) {
  const [form, setForm] = useState<{ open: boolean; record: T | null; session: number }>({
    open: false,
    record: null,
    session: 0,
  });
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: ConfirmKind; record: T } | null>(null);
  const [busyAction, setBusyAction] = useState<WorkflowAction | null>(null);
  const [actionFailed, setActionFailed] = useState(false);

  const viewing = viewingId ? (records.find((r) => r.id === viewingId) ?? null) : null;

  function openForm(record: T | null) {
    if (record ? !canEditRecord(access, record) : !canCreate(access)) return;
    setViewingId(null);
    setForm((f) => ({ open: true, record, session: f.session + 1 }));
  }

  function closeForm() {
    setForm((f) => ({ ...f, open: false }));
  }

  function openView(record: T) {
    setActionFailed(false);
    setViewingId(record.id);
  }

  function closeView() {
    setViewingId(null);
    setActionFailed(false);
  }

  function handleAction(action: WorkflowAction, record: WorkflowRecord) {
    const target = records.find((r) => r.id === record.id);
    if (!target) return;
    setActionFailed(false);
    if (action === 'edit') return openForm(target);
    if (action === 'submit') {
      setBusyAction('submit');
      actions
        .submit(target.id)
        .catch(() => setActionFailed(true))
        .finally(() => setBusyAction(null));
      return;
    }
    setConfirm({ kind: action, record: target });
  }

  function runConfirm(reason: string): Promise<unknown> {
    if (!confirm) return Promise.resolve();
    const { kind, record } = confirm;
    if (kind === 'approve') return actions.approve(record.id);
    if (kind === 'return') return actions.returnForCorrection(record.id, reason);
    return actions.voidRecord(record.id, reason);
  }

  return {
    form,
    openForm,
    closeForm,
    viewing,
    openView,
    closeView,
    busyAction,
    actionFailed,
    handleAction,
    confirm: confirm && { kind: confirm.kind, reference: confirm.record.reference },
    runConfirm,
    closeConfirm: () => setConfirm(null),
  };
}
