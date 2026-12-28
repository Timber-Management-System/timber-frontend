'use client';

import { PageBody } from '@/shared/components/layout/PageBody';

import { useInventoryReport } from '../hooks/useInventoryReport';
import { AgeingSection } from './AgeingSection';
import { InventoryHeader } from './InventoryHeader';
import { StockGroupSummarySection } from './StockGroupSummarySection';
import { StockSummaryCards } from './StockSummaryCards';
import { StockTable } from './StockTable';

export function InventoryAgeingPage() {
  const {
    filters,
    setFilters,
    data,
    viewState,
    errorMessage,
    groupBy,
    setGroupBy,
    activeGroupSummaries,
    setCategoryTab,
    applyFilters,
    resetFilters,
    retry,
  } = useInventoryReport();

  const handleExportPdf = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const itemsToExport = data?.items ?? [];
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Item Code,Type,Species,Grade,Size,Location,Reference,Volume (m3),Age (days),Status\n' +
      itemsToExport
        .map(
          (i) =>
            `"${i.itemCode}","${i.type}","${i.species}","${i.grade}","${i.size}","${i.location}","${i.reference}",${i.quantityM3},${i.ageDays},"${i.status}"`
        )
        .join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `inventory_ageing_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <PageBody>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* 1. Page Header with Title and Breadcrumb */}
      <InventoryHeader />

      {/* 2. Stock Summary KPI Cards */}
      <StockSummaryCards
        summary={data?.summary ?? null}
        isLoading={viewState === 'loading'}
      />

      {/* 3. Ageing Buckets Section */}
      <AgeingSection
        buckets={data?.ageingBuckets ?? []}
        isLoading={viewState === 'loading'}
      />

      {/* 4. Stock Group Summary Section (Species / Grade / Size / Location) */}
      <StockGroupSummarySection
        groupBy={groupBy}
        onGroupByChange={setGroupBy}
        summaries={activeGroupSummaries}
        isLoading={viewState === 'loading'}
      />

      {/* 5. Self-Contained Stock Details Table with Integrated Filters, Category Tabs & Pagination */}
      <StockTable
        items={data?.items ?? []}
        viewState={viewState}
        errorMessage={errorMessage}
        totalItems={data?.summary?.totalItems ?? 248}
        totalVolumeM3={data?.summary?.totalVolumeM3 ?? 1240.0}
        reservedVolumeM3={data?.summary?.reservedVolumeM3 ?? 120.0}
        facets={data?.facets}
        filters={filters}
        onFilterChange={setFilters}
        onCategoryTabChange={setCategoryTab}
        onApplyFilters={applyFilters}
        onResetFilters={resetFilters}
        onRetry={retry}
        onExportPdf={handleExportPdf}
        onExportExcel={handleExportExcel}
      />
      </div>
    </PageBody>
  );
}
