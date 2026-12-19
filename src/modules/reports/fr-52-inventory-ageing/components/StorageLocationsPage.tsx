'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { getZoneSubBays } from '../api/inventoryReportApi';
import { useStorageLocations } from '../hooks/useStorageLocations';
import type { AgeBucketId, StockItem, StorageZone } from '../types';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import styles from './StorageLocationsPage.module.css';

const AGE_BRACKET_META: Record<
  AgeBucketId,
  {
    badgeTone: BadgeTone;
    statusLabel: string;
    legendLabel: string;
    boxClass: string;
  }
> = {
  '0-30': {
    badgeTone: 'ok',
    statusLabel: 'Healthy · 0–30d',
    legendLabel: '0–30 days',
    boxClass: styles.bracket0To30,
  },
  '31-60': {
    badgeTone: 'neutral',
    statusLabel: 'Normal · 31–60d',
    legendLabel: '31–60 days',
    boxClass: styles.bracket31To60,
  },
  '61-90': {
    badgeTone: 'warn',
    statusLabel: 'Watch · 61–90d',
    legendLabel: '61–90 days',
    boxClass: styles.bracket61To90,
  },
  '90+': {
    badgeTone: 'crit',
    statusLabel: 'Overdue · 90+d',
    legendLabel: '90+ days',
    boxClass: styles.bracket90Plus,
  },
};

const BRACKET_ORDER: AgeBucketId[] = ['0-30', '31-60', '61-90', '90+'];

function getAgeBracket(days: number): AgeBucketId {
  if (days <= 30) return '0-30';
  if (days <= 60) return '31-60';
  if (days <= 90) return '61-90';
  return '90+';
}

function getStatusTone(status: StockItem['status']): BadgeTone {
  switch (status) {
    case 'Available':
      return 'ok';
    case 'Reserved':
    case 'In processing':
    case 'Low stock':
      return 'warn';
    case 'Damaged':
      return 'crit';
    default:
      return 'neutral';
  }
}

export function StorageLocationsPage() {
  const { data, viewState, errorMessage, retry } = useStorageLocations();
  const zones = useMemo(() => data?.zones ?? [], [data]);
  const isLiveLayout = data?.isLiveLayout ?? false;
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [highlightedBracket, setHighlightedBracket] = useState<AgeBucketId | null>(null);
  const [selectedSubBay, setSelectedSubBay] = useState<string>('ALL');
  const [itemSearch, setItemSearch] = useState<string>('');
  const [speciesFilter, setSpeciesFilter] = useState<string>('ALL');
  const [ageFilter, setAgeFilter] = useState<AgeBucketId | 'ALL'>('ALL');
  const detailSectionRef = useRef<HTMLDivElement>(null);

  const selectedZone = zones.find((z) => z.id === selectedZoneId) ?? zones[0] ?? null;

  const totals = useMemo(() => {
    const items = zones.reduce((sum, z) => sum + z.itemCount, 0);
    const volumeM3 = zones.reduce((sum, z) => sum + z.volumeM3, 0);
    const reservedM3 = zones.reduce((sum, z) => sum + (z.reservedM3 ?? 0), 0);
    const overdueCount = zones.filter((z) => z.ageBracket === '90+').length;
    return { items, volumeM3, reservedM3, overdueCount };
  }, [zones]);

  const subBays = useMemo(
    () => (isLiveLayout || !selectedZone ? [] : getZoneSubBays(selectedZone.id)),
    [isLiveLayout, selectedZone]
  );
  const zoneItems = useMemo(
    () => (selectedZone ? data?.itemsByZoneId[selectedZone.id] ?? [] : []),
    [data, selectedZone]
  );

  const speciesBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; volumeM3: number; oldestDays: number }>();
    for (const item of zoneItems) {
      const prev = map.get(item.species) ?? { count: 0, volumeM3: 0, oldestDays: 0 };
      map.set(item.species, {
        count: prev.count + 1,
        volumeM3: prev.volumeM3 + item.quantityM3,
        oldestDays: Math.max(prev.oldestDays, item.ageDays),
      });
    }
    const totalVol = zoneItems.reduce((sum, i) => sum + i.quantityM3, 0);
    return Array.from(map.entries())
      .map(([species, stat]) => ({
        species,
        ...stat,
        pct: totalVol > 0 ? Math.round((stat.volumeM3 / totalVol) * 100) : 0,
      }))
      .sort((a, b) => b.volumeM3 - a.volumeM3);
  }, [zoneItems]);

  const ageBreakdown = useMemo(() => {
    const counts: Record<AgeBucketId, number> = { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 };
    for (const item of zoneItems) {
      counts[getAgeBracket(item.ageDays)] += 1;
    }
    return BRACKET_ORDER.map((bracket) => ({
      bracket,
      label: AGE_BRACKET_META[bracket].legendLabel,
      tone: AGE_BRACKET_META[bracket].badgeTone,
      count: counts[bracket],
    }));
  }, [zoneItems]);

  const speciesOptions = useMemo(
    () => Array.from(new Set(zoneItems.map((i) => i.species))).sort(),
    [zoneItems]
  );

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return zoneItems.filter((item) => {
      if (selectedSubBay !== 'ALL' && item.subBay !== selectedSubBay) return false;
      if (speciesFilter !== 'ALL' && item.species !== speciesFilter) return false;
      if (ageFilter !== 'ALL' && getAgeBracket(item.ageDays) !== ageFilter) return false;
      if (
        q &&
        !item.itemCode.toLowerCase().includes(q) &&
        !item.species.toLowerCase().includes(q) &&
        !(item.subBay ?? '').toLowerCase().includes(q) &&
        !item.reference.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [zoneItems, selectedSubBay, speciesFilter, ageFilter, itemSearch]);

  const handleSelectZone = (zoneId: string) => {
    setSelectedZoneId(zoneId);
    setSelectedSubBay('ALL');
    setItemSearch('');
    setSpeciesFilter('ALL');
    setAgeFilter('ALL');
    detailSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleToggleBracket = (bracket: AgeBucketId) => {
    setHighlightedBracket((prev) => (prev === bracket ? null : bracket));
  };

  const handleResetZoneFilters = () => {
    setSelectedSubBay('ALL');
    setItemSearch('');
    setSpeciesFilter('ALL');
    setAgeFilter('ALL');
  };

  const handleExportPdf = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  if (viewState === 'loading') {
    return (
      <div className={styles.container}>
        <div className={styles.stateCard} role="status">
          Loading storage locations...
        </div>
      </div>
    );
  }

  if (viewState === 'error') {
    return (
      <div className={styles.container}>
        <div className={styles.stateCard} role="alert">
          <h2 className={styles.title}>Unable to load storage locations</h2>
          <p className={styles.subtitle}>
            {errorMessage || 'The server did not answer. Try again.'}
          </p>
          <Button variant="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!selectedZone) {
    return (
      <div className={styles.container}>
        <div className={styles.stateCard}>
          <h2 className={styles.title}>No storage locations found</h2>
          <p className={styles.subtitle}>
            Add a location before you open this page.
          </p>
          <Link
            href="/reports/inventory-ageing"
            className={buttonClassName({ variant: 'secondary', size: 'sm' })}
          >
            Back to report
          </Link>
        </div>
      </div>
    );
  }

  const splitAt = Math.ceil(zones.length / 2);
  const topRowZones = zones.slice(0, splitAt);
  const bottomRowZones = zones.slice(splitAt);
  const selectedMeta = AGE_BRACKET_META[selectedZone.ageBracket];
  const selectedVolumeShare =
    totals.volumeM3 > 0 ? Math.round((selectedZone.volumeM3 / totals.volumeM3) * 100) : 0;
  const availableVolumeM3 = Math.max(0, selectedZone.volumeM3 - (selectedZone.reservedM3 ?? 0));
  const hasZoneFilters =
    selectedSubBay !== 'ALL' ||
    speciesFilter !== 'ALL' ||
    ageFilter !== 'ALL' ||
    itemSearch.trim() !== '';

  const renderZoneButton = (zone: StorageZone) => {
    const isSelected = zone.id === selectedZone.id;
    const isDimmed = highlightedBracket !== null && zone.ageBracket !== highlightedBracket;
    const meta = AGE_BRACKET_META[zone.ageBracket];
    const volumePct = totals.volumeM3 > 0 ? Math.round((zone.volumeM3 / totals.volumeM3) * 100) : 0;

    return (
      <button
        key={zone.id}
        type="button"
        className={`${styles.zoneBox} ${meta.boxClass} ${
          isSelected ? styles.zoneBoxSelected : ''
        } ${isDimmed ? styles.zoneBoxDimmed : ''}`}
        onClick={() => handleSelectZone(zone.id)}
        aria-pressed={isSelected}
      >
        <div className={styles.zoneTop}>
          <div className={styles.zoneHeaderLine}>
            <span className={styles.zoneName}>{zone.name}</span>
            {(zone.ageBracket === '90+' || zone.ageBracket === '61-90') && (
              <span
                className={`${styles.zoneAlertChip} ${
                  zone.ageBracket === '90+' ? styles.zoneAlertCrit : styles.zoneAlertWarn
                }`}
              >
                {zone.oldestDays}d
              </span>
            )}
          </div>
          <span className={styles.zoneSubtitle}>{zone.subtitle}</span>
        </div>

        <div className={styles.zoneBottom}>
          <span className={styles.zoneMeta}>
            {zone.itemCount} items · {zone.volumeM3.toFixed(1)} m³
          </span>
          <div className={styles.zoneShareTrack} aria-hidden="true">
            <div className={styles.zoneShareFill} style={{ width: `${volumePct}%` }} />
          </div>
          <div className={styles.zoneFooterRow}>
            <span className={styles.zoneOldest}>Oldest {zone.oldestDays} days</span>
            <span className={styles.zoneSharePct}>{volumePct}% stock</span>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className={styles.container}>
      {/* Breadcrumb */}
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/reports">Reports</Link>
        <span>/</span>
        <Link href="/reports/inventory-ageing">Inventory & Ageing</Link>
        <span>/</span>
        <span className={styles.breadcrumbCurrent}>Storage locations</span>
      </nav>

      {/* Header */}
      <div className={styles.headerRow}>
        <div className={styles.titleArea}>
          <div className={styles.titleGroup}>
            <h1 className={styles.title}>Storage Locations</h1>
            <Badge tone="neutral">Optional page</Badge>
          </div>
          <p className={styles.subtitle}>
            Schematic view of yards, sawmill and racks. Click any zone to inspect its racks,
            species, logs and ageing details below (FR-30, FR-57).
          </p>
        </div>

        <div className={styles.actions}>
          <Link
            href="/reports/inventory-ageing"
            className={buttonClassName({ variant: 'secondary', size: 'sm' })}
          >
            Back to report
          </Link>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Icon name="file" size={14} />}
            onClick={handleExportPdf}
          >
            Export PDF
          </Button>
        </div>
      </div>

      {/* Site-wide Summary Strip */}
      <div className={styles.summaryStrip} aria-label="Yard totals">
        <div className={styles.summaryStat}>
          <span className={styles.summaryLabel}>Active zones</span>
          <span className={styles.summaryValue}>{zones.length}</span>
        </div>
        <div className={styles.summaryStat}>
          <span className={styles.summaryLabel}>Total items</span>
          <span className={styles.summaryValue}>{totals.items}</span>
        </div>
        <div className={styles.summaryStat}>
          <span className={styles.summaryLabel}>Total volume</span>
          <span className={styles.summaryValue}>{totals.volumeM3.toFixed(1)} m³</span>
        </div>
        <div className={styles.summaryStat}>
          <span className={styles.summaryLabel}>Reserved</span>
          <span className={styles.summaryValue}>{totals.reservedM3.toFixed(1)} m³</span>
        </div>
        <div className={styles.summaryStat}>
          <span className={styles.summaryLabel}>Zones 90+ days</span>
          <span
            className={`${styles.summaryValue} ${
              totals.overdueCount > 0 ? styles.summaryCrit : ''
            }`}
          >
            {totals.overdueCount}
          </span>
        </div>
      </div>

      {/* Full-Width Schematic Site Layout Map */}
      <div className={styles.mapCard}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Site layout</h2>
          <span className={styles.cardHint}>
            Click a zone to inspect racks &amp; logs below · Shade = oldest item
          </span>
        </div>

        <div className={styles.schematicLayout}>
          <div className={styles.schematicRowTop}>{topRowZones.map(renderZoneButton)}</div>
          <div className={styles.schematicRowBottom}>{bottomRowZones.map(renderZoneButton)}</div>
        </div>

        {/* Interactive Age Legend */}
        <div className={styles.legend}>
          <span className={styles.legendLabel}>Oldest item:</span>
          <div className={styles.legendItems}>
            {BRACKET_ORDER.map((bracket) => {
              const meta = AGE_BRACKET_META[bracket];
              const isActive = highlightedBracket === bracket;
              return (
                <button
                  key={bracket}
                  type="button"
                  onClick={() => handleToggleBracket(bracket)}
                  className={`${styles.legendItemBtn} ${
                    isActive ? styles.legendItemBtnActive : ''
                  }`}
                  aria-pressed={isActive}
                >
                  <span className={`${styles.legendSwatch} ${meta.boxClass}`} />
                  <span>{meta.legendLabel}</span>
                </button>
              );
            })}
            {highlightedBracket && (
              <button
                type="button"
                onClick={() => setHighlightedBracket(null)}
                className={styles.legendResetBtn}
              >
                Show all
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Full Zone Breakdown Section directly under the Site Layout Map */}
      <section
        ref={detailSectionRef}
        className={styles.zoneDetailSection}
        aria-label={`Details for ${selectedZone.name}`}
      >
        {/* 1. Selected Zone Overview Card */}
        <div className={styles.zoneOverviewCard}>
          <div className={styles.zoneOverviewHeader}>
            <div className={styles.zoneOverviewTitleBlock}>
              <div className={styles.zoneOverviewBadges}>
                <span className={styles.selectedEyebrow}>Selected Zone Breakdown</span>
                <Badge tone={selectedMeta.badgeTone}>{selectedMeta.statusLabel}</Badge>
              </div>
              <h2 className={styles.zoneOverviewTitle}>
                {selectedZone.name} · {selectedZone.subtitle}
              </h2>
              <p className={styles.zoneOverviewDesc}>
                <strong>{selectedZone.type}</strong> - {selectedZone.description}
              </p>
            </div>
          </div>

          <div className={styles.zoneKpiGrid}>
            <div className={styles.zoneKpiBox}>
              <span className={styles.fieldLabel}>Items in Zone</span>
              <span className={styles.zoneKpiValue}>{selectedZone.itemCount}</span>
            </div>
            <div className={styles.zoneKpiBox}>
              <span className={styles.fieldLabel}>Total Volume ({selectedVolumeShare}% site)</span>
              <span className={styles.zoneKpiValue}>{selectedZone.volumeM3.toFixed(1)} m³</span>
            </div>
            <div className={styles.zoneKpiBox}>
              <span className={styles.fieldLabel}>Available Volume</span>
              <span className={styles.zoneKpiValue}>{availableVolumeM3.toFixed(1)} m³</span>
            </div>
            <div className={styles.zoneKpiBox}>
              <span className={styles.fieldLabel}>Reserved Volume</span>
              <span className={styles.zoneKpiValue}>
                {(selectedZone.reservedM3 ?? 0).toFixed(1)} m³
              </span>
            </div>
            <div className={styles.zoneKpiBox}>
              <span className={styles.fieldLabel}>Oldest Item</span>
              <span className={styles.zoneKpiValue}>{selectedZone.oldestDays} days</span>
            </div>
          </div>
        </div>

        {/* 2. Racks / Sub-Bays inside this Zone (mock data only; live data has no sub-bay level) */}
        {!isLiveLayout && (
        <div className={styles.subCard}>
          <div className={styles.subCardHeader}>
            <div>
              <h3 className={styles.cardTitle}>Racks &amp; Sub-Bays in {selectedZone.name}</h3>
              <span className={styles.cardHint}>
                Click a rack or bay to filter the logs and stock items below
              </span>
            </div>
            {selectedSubBay !== 'ALL' && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSelectedSubBay('ALL')}
              >
                Show all bays ({subBays.length})
              </Button>
            )}
          </div>

          <div className={styles.subBayGrid}>
            {subBays.map((bay) => {
              const baySelected = selectedSubBay === bay.name;
              const bayMeta = AGE_BRACKET_META[bay.ageBracket];
              return (
                <button
                  key={bay.id}
                  type="button"
                  onClick={() => setSelectedSubBay(baySelected ? 'ALL' : bay.name)}
                  className={`${styles.subBayCard} ${baySelected ? styles.subBayCardSelected : ''}`}
                  aria-pressed={baySelected}
                >
                  <div className={styles.subBayTop}>
                    <div>
                      <div className={styles.subBayName}>{bay.name}</div>
                      <div className={styles.subBayCategory}>{bay.category}</div>
                    </div>
                    <Badge tone={bayMeta.badgeTone}>{bay.oldestDays}d max</Badge>
                  </div>

                  <div className={styles.subBayMetaRow}>
                    <span className={styles.numberCell}>
                      {bay.itemCount} items · {bay.volumeM3.toFixed(1)} m³
                    </span>
                  </div>

                  <div className={styles.subBaySpecies}>
                    <span className={styles.subBaySpeciesLabel}>Species:</span>{' '}
                    <span>{bay.speciesSummary}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        )}

        {/* 3. Species Mix & Age Distribution inside this Zone */}
        <div className={styles.breakdownGrid}>
          <div className={styles.subCard}>
            <div className={styles.subCardHeader}>
              <h3 className={styles.cardTitle}>Species in {selectedZone.name}</h3>
              <span className={styles.tableCount}>{speciesBreakdown.length} species</span>
            </div>
            <div className={styles.speciesBarList}>
              {speciesBreakdown.map((sp) => (
                <div key={sp.species} className={styles.speciesBarRow}>
                  <div className={styles.speciesBarLabels}>
                    <span className={styles.speciesBarName}>{sp.species}</span>
                    <span className={styles.speciesBarStats}>
                      {sp.count} sample {sp.count === 1 ? 'lot' : 'lots'} ·{' '}
                      {sp.volumeM3.toFixed(2)} m³ · oldest {sp.oldestDays}d
                    </span>
                  </div>
                  <div className={styles.speciesTrack} aria-hidden="true">
                    <div className={styles.speciesFill} style={{ width: `${sp.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.subCard}>
            <div className={styles.subCardHeader}>
              <h3 className={styles.cardTitle}>Age Profile ({selectedZone.name})</h3>
              <span className={styles.tableCount}>Click bracket to filter logs</span>
            </div>
            <div className={styles.agePillGrid}>
              {ageBreakdown.map((bucket) => {
                const isActive = ageFilter === bucket.bracket;
                return (
                  <button
                    key={bucket.bracket}
                    type="button"
                    onClick={() => setAgeFilter(isActive ? 'ALL' : bucket.bracket)}
                    className={`${styles.ageStatCard} ${
                      isActive ? styles.ageStatCardActive : ''
                    }`}
                    aria-pressed={isActive}
                  >
                    <Badge tone={bucket.tone}>{bucket.label}</Badge>
                    <span className={styles.ageStatCount}>
                      {bucket.count} {bucket.count === 1 ? 'record' : 'records'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Logs & Stock Items Table inside Selected Location */}
        <div className={styles.tableCard}>
          <div className={styles.tableHeaderRow}>
            <div className={styles.tableTitleGroup}>
              <h3 className={styles.cardTitle}>
                Logs &amp; Stock Items in {selectedZone.name}
                {selectedSubBay !== 'ALL' ? ` · ${selectedSubBay}` : ''}
              </h3>
              <span className={styles.tableCount}>
                Showing {filteredItems.length} of {zoneItems.length} tracked lots
              </span>
            </div>

            <div className={styles.tableFilters}>
              <div className={styles.searchBox}>
                <Icon name="search" size={14} className={styles.searchIcon} />
                <input
                  type="text"
                  className={styles.filterInput}
                  placeholder="Search log ID, species, bay..."
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  aria-label="Search logs in this location"
                />
              </div>

              <select
                className={styles.filterSelect}
                value={speciesFilter}
                onChange={(e) => setSpeciesFilter(e.target.value)}
                aria-label="Filter by species"
              >
                <option value="ALL">All species</option>
                {speciesOptions.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>

              <select
                className={styles.filterSelect}
                value={ageFilter}
                onChange={(e) => setAgeFilter(e.target.value as AgeBucketId | 'ALL')}
                aria-label="Filter by age"
              >
                <option value="ALL">All ages</option>
                {BRACKET_ORDER.map((b) => (
                  <option key={b} value={b}>
                    {AGE_BRACKET_META[b].legendLabel}
                  </option>
                ))}
              </select>

              {hasZoneFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetZoneFilters}
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          <DataTable
            caption={`Stock in ${selectedZone.name}`}
            minWidth={980}
            empty={
              <EmptyState
                icon="search"
                title={`No logs or stock items match your selected bay or filters in ${selectedZone.name}.`}
              />
            }
          >
            <thead>
              <tr>
                <th scope="col">Item / Log ID</th>
                {!isLiveLayout && <th scope="col">Rack / Bay</th>}
                <th scope="col">Type</th>
                <th scope="col">Species</th>
                <th scope="col">Grade &amp; Size</th>
                <th scope="col" className={tableStyles.num}>Volume (m³)</th>
                <th scope="col" className={tableStyles.num}>Age</th>
                <th scope="col">Status</th>
                <th scope="col" className={tableStyles.actions}>Traceability</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                  const itemBracket = getAgeBracket(item.ageDays);
                  const itemMeta = AGE_BRACKET_META[itemBracket];
                  return (
                    <tr key={item.id}>
                      <td className={tableStyles.mono}>
                        {item.itemCode}
                      </td>
                      {!isLiveLayout && <td>{item.subBay ?? 'General'}</td>}
                      <td>{item.type}</td>
                      <td className={tableStyles.strong}>{item.species}</td>
                      <td>
                        {item.grade !== '-' && item.grade !== 'N/A'
                          ? `Gr ${item.grade} · ${item.size}`
                          : item.size}
                      </td>
                      <td className={tableStyles.num}>
                        {item.quantityM3.toFixed(3)}
                      </td>
                      <td className={tableStyles.num}>
                        <Badge tone={itemMeta.badgeTone}>{item.ageDays}d</Badge>
                      </td>
                      <td>
                        <Badge tone={getStatusTone(item.status)}>{item.status}</Badge>
                      </td>
                      <td className={tableStyles.actions}>
                        <Link
                          href={`/reports/inventory-ageing/${encodeURIComponent(item.id)}`}
                          className={styles.traceLink}
                        >
                          Traceability →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </DataTable>
        </div>
      </section>
    </div>
  );
}
