'use client';

/** Safety incidents and their actions. Each action updates the list with the incident the API returns. */
import { useMemo } from 'react';

import {
  changeSafetyIncidentStatus,
  listSafetyIncidents,
  reportSafetyIncident,
  updateSafetyIncident,
} from '../api/safety-incidents.api';
import type { Fr18User } from '../types/roles.types';
import type { IncidentStatus, SafetyIncidentInput } from '../types/safety-incident.types';

import { useRecordList } from './useRecordList';

export function useSafetyIncidents(user: Fr18User) {
  const { records, workOrders, loading, error, reload, saveAndRefresh } = useRecordList(listSafetyIncidents);

  const actions = useMemo(
    () => ({
      /** Reports a new incident (status REPORTED), then refreshes the table. */
      report: (input: SafetyIncidentInput) => saveAndRefresh(reportSafetyIncident(input, user)),
      /** Corrects the details (status kept), then refreshes the table. */
      update: (id: string, input: SafetyIncidentInput) => saveAndRefresh(updateSafetyIncident(id, input)),
      changeStatus: (id: string, next: IncidentStatus, note: string) =>
        saveAndRefresh(changeSafetyIncidentStatus(id, next, note, user)),
    }),
    [saveAndRefresh, user],
  );

  return { incidents: records, workOrders, loading, error, reload, actions };
}
