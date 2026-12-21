'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/shared/lib/api-client';
import { customersApi } from '../api/customers.api';
import {
  toCreateCustomerRequest,
  toUpdateCustomerRequest,
  validateNewCustomerInput,
} from '../schemas/customer.schema';
import type {
  BackendCustomerResponse,
  CustomerListItem,
  NewCustomerFormInput,
  UpdateCustomerFormInput,
} from '../types/customer.types';

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.fieldErrors.length > 0) {
      return err.fieldErrors.map((fe) => `${fe.field}: ${fe.message}`).join(', ');
    }
    return err.serverMessage || err.message || fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function useCustomerList() {
  const [customers, setCustomers] = useState<CustomerListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await customersApi.listCustomers();
      setCustomers(list);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load customers from server.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await reload();
    })();
  }, [reload]);

  return { customers, loading, error, reload };
}

export function useCreateCustomer() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createCustomer = useCallback(
    async (input: NewCustomerFormInput): Promise<BackendCustomerResponse | null> => {
      setError(null);
      const validationError = validateNewCustomerInput(input);
      if (validationError) {
        setError(validationError);
        return null;
      }

      setSubmitting(true);
      try {
        const dto = toCreateCustomerRequest(input);
        return await customersApi.createCustomer(dto);
      } catch (err) {
        setError(extractApiErrorMessage(err, 'Failed to save customer.'));
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [],
  );

  return { createCustomer, submitting, error, setError };
}

export function useUpdateCustomer() {
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateCustomer = useCallback(
    async (
      id: string | number,
      input: UpdateCustomerFormInput,
    ): Promise<BackendCustomerResponse | null> => {
      setUpdating(true);
      setError(null);
      try {
        const dto = toUpdateCustomerRequest(input);
        return await customersApi.updateCustomer(id, dto);
      } catch (err) {
        setError(extractApiErrorMessage(err, 'Failed to update customer details.'));
        return null;
      } finally {
        setUpdating(false);
      }
    },
    [],
  );

  return { updateCustomer, updating, error, setError };
}
