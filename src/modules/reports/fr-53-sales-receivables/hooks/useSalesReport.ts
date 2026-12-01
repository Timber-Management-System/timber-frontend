'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  fetchCustomerStatement,
  fetchSalesReportData,
} from '../api/salesReportApi';
import type {
  CustomerStatementData,
  FilterTab,
  ProductSalesRow,
  ReceivablesAgeingBucket,
  SalesOverviewKpis,
  SalesReportFilters,
  SalesTrendPoint,
  TopCustomer,
  UnpaidInvoiceRow,
  ViewState,
} from '../types/salesReport.types';

const INITIAL_FILTERS: SalesReportFilters = {
  tab: 'ALL',
  searchQuery: '',
  dateFrom: '',
  dateTo: '',
  species: 'ALL',
};

export function useSalesReport() {
  const [filters, setFilters] = useState<SalesReportFilters>(INITIAL_FILTERS);
  const [activeFilters, setActiveFilters] = useState<SalesReportFilters>(INITIAL_FILTERS);
  const [viewState, setViewState] = useState<ViewState>('ready');

  const [kpis, setKpis] = useState<SalesOverviewKpis | null>(null);
  const [topCustomers, setTopCustomers] = useState<TopCustomer[]>([]);
  const [trend, setTrend] = useState<SalesTrendPoint[]>([]);
  const [productSales, setProductSales] = useState<ProductSalesRow[]>([]);
  const [ageingBuckets, setAgeingBuckets] = useState<ReceivablesAgeingBucket[]>([]);
  const [invoices, setInvoices] = useState<UnpaidInvoiceRow[]>([]);
  const [counts, setCounts] = useState({ all: 86, unpaid: 24, overdue: 9, paid: 53 });

  // Statement modal state
  const [isStatementOpen, setIsStatementOpen] = useState(false);
  const [statementData, setStatementData] = useState<CustomerStatementData | null>(null);

  const loadData = useCallback(
    async (currentFilters: SalesReportFilters, forced?: ViewState) => {
      const stateToUse = forced || 'ready';
      setViewState(stateToUse);

      if (stateToUse === 'error') {
        return;
      }

      try {
        const res = await fetchSalesReportData(currentFilters, stateToUse);
        setKpis(res.kpis);
        setTopCustomers(res.topCustomers);
        setTrend(res.trend);
        setProductSales(res.productSales);
        setAgeingBuckets(res.ageingBuckets);
        setInvoices(res.invoices);
        setCounts(res.counts);
      } catch {
        setViewState('error');
      }
    },
    []
  );

  useEffect(() => {
    let active = true;

    if (viewState === 'error') {
      return;
    }

    fetchSalesReportData(activeFilters, viewState)
      .then((res) => {
        if (!active) return;
        setKpis(res.kpis);
        setTopCustomers(res.topCustomers);
        setTrend(res.trend);
        setProductSales(res.productSales);
        setAgeingBuckets(res.ageingBuckets);
        setInvoices(res.invoices);
        setCounts(res.counts);
      })
      .catch(() => {
        if (!active) return;
        setViewState('error');
      });

    return () => {
      active = false;
    };
  }, [activeFilters, viewState]);

  const handleTabChange = (tab: FilterTab) => {
    const updated = { ...filters, tab };
    setFilters(updated);
    setActiveFilters(updated);
    loadData(updated, viewState);
  };

  const applyFilters = () => {
    setActiveFilters({ ...filters });
    loadData(filters, viewState);
  };

  const resetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setActiveFilters(INITIAL_FILTERS);
    loadData(INITIAL_FILTERS, 'ready');
  };

  const retry = () => {
    loadData(activeFilters, 'ready');
  };

  const simulateState = (st: ViewState) => {
    if (st === 'over-limit') {
      // Open customer statement in over-limit state
      openStatement('CUS-2026-0045', true);
      setViewState('ready');
      return;
    }
    if (st === 'error') {
      setViewState('error');
      return;
    }
    loadData(activeFilters, st);
  };

  const openStatement = async (customerCode: string, forceOverLimit: boolean = false) => {
    const data = await fetchCustomerStatement(customerCode, forceOverLimit);
    setStatementData(data);
    setIsStatementOpen(true);
  };

  const closeStatement = () => {
    setIsStatementOpen(false);
    setStatementData(null);
  };

  return {
    filters,
    setFilters,
    viewState,
    kpis,
    topCustomers,
    trend,
    productSales,
    ageingBuckets,
    invoices,
    counts,
    handleTabChange,
    applyFilters,
    resetFilters,
    retry,
    simulateState,
    isStatementOpen,
    statementData,
    openStatement,
    closeStatement,
  };
}
