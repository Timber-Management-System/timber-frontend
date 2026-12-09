'use client';

/** Labour records and their actions. Each action updates the list with the record the API returns. */
import { useMemo } from 'react';

import {
  approveLabourRecord,
  createLabourRecord,
  listLabourRecords,
  returnLabourRecord,
  submitLabourRecord,
  updateLabourRecord,
  voidLabourRecord,
} from '../api/labour-records.api';
import type { LabourRecordInput } from '../types/labour-record.types';
import type { Fr18User } from '../types/user.types';

import { useRecordList } from './useRecordList';

export function useLabourRecords(user: Fr18User) {
  const { records, workOrders, loading, error, reload, upsert, saveAndRefresh } = useRecordList(listLabourRecords);

  const actions = useMemo(
    () => ({
      /** Saves a new record as a Draft, then refreshes the table. */
      create: (input: LabourRecordInput) => saveAndRefresh(createLabourRecord(input, user)),
      /** Updates a record (its status is kept), then refreshes the table. */
      update: (id: string, input: LabourRecordInput) => saveAndRefresh(updateLabourRecord(id, input, user)),
      submit: (id: string) => submitLabourRecord(id).then(upsert),
      approve: (id: string) => approveLabourRecord(id, user).then(upsert),
      returnForCorrection: (id: string, note: string) => returnLabourRecord(id, note, user).then(upsert),
      voidRecord: (id: string, reason: string) => voidLabourRecord(id, reason, user).then(upsert),
    }),
    [saveAndRefresh, upsert, user],
  );

  return { records, workOrders, loading, error, reload, actions };
}
