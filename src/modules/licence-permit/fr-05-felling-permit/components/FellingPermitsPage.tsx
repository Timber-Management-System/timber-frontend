'use client';

/**
 * FR-05 · S-02.1 Licences & permits register – felling permits.
 *
 *   tiles (click to filter) → search & filters → table → ••• View / Edit / Amend quota / Approve / Reject / Suspend
 *
 * Compliance Officers create, amend and approve (licences-permits C/U/A); everyone else with read
 * access sees the register only. No delete (BR-09).
 */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';

import { remainingQuota } from '@/business-rules/br-01-permit-quota';
import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { Meter } from '@/shared/components/ui/Meter';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { decideFellingPermit, setPermitSuspended } from '../api/felling-permit.api';
import { useFellingPermits } from '../hooks/useFellingPermits';
import type { FellingPermit } from '../types/felling-permit.types';

import { AmendQuotaDialog } from './AmendQuotaDialog';
import styles from './FellingPermit.module.css';
import { PermitDetailsDialog } from './PermitDetailsDialog';
import {
  blocksFelling,
  canAmend,
  displayStatus,
  isEditable,
  STATUS_TONE,
  type PermitDisplayStatus,
} from './status';

const AREA = 'licences-permits';
export const NEW_PERMIT_HREF = '/licence-permit/felling-permit/new';
export const editPermitHref = (id: string) =>
  `/licence-permit/felling-permit/${encodeURIComponent(id)}/edit`;

type Popup =
  | {
      kind: 'view' | 'amend' | 'approve' | 'reject' | 'suspend' | 'reinstate';
      permit: FellingPermit;
    }
  | null;

type QuickFilter = 'ALL' | 'ACTIVE' | 'EXPIRING' | 'BLOCKED' | 'PENDING';

/** useSearchParams needs a Suspense boundary in the App Router. */
export function FellingPermitsPage() {
  return (
    <Suspense>
      <FellingPermitsRegister />
    </Suspense>
  );
}

function FellingPermitsRegister() {
  const t = useT();
  const router = useRouter();
  const locale = useLocale();
  const today = companyToday();
  const { permits, loading, error, replace } = useFellingPermits();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const canApprove = usePermission(AREA, 'A');

  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');
  const params = useSearchParams();

  // ?q=FP-2026-005 opens the list already searched for that permit (links from reports, FR-50).
  const [query, setQuery] = useState(() => params.get('q') ?? '');
  const [quick, setQuick] = useState<QuickFilter>('ALL');
  const [status, setStatus] = useState<PermitDisplayStatus | ''>('');
  const [species, setSpecies] = useState('');

  // Coming back from the form page (?saved=FP-2026-007&as=draft): confirm what was saved.
  const savedRef = params.get('saved');
  const flash =
    message ||
    (savedRef
      ? t(
          params.get('as') === 'draft'
            ? 'fellingPermit.draftMsg'
            : 'fellingPermit.sentMsg',
          { ref: savedRef },
        )
      : '');

  const rows = useMemo(
    () =>
      permits.map((p) => ({
        permit: p,
        status: displayStatus(p, today),
      })),
    [permits, today],
  );

  const count = (fn: (s: PermitDisplayStatus) => boolean) =>
    rows.filter((r) => fn(r.status)).length;

  // Quota felled across the permits that can still be felled against (the Active tile's bar).
  const activeQuota = rows
    .filter((r) => r.status === 'ACTIVE' || r.status === 'EXPIRING')
    .reduce(
      (sum, { permit }) => ({
        quota: sum.quota + permit.quotaM3,
        used: sum.used + permit.usedM3,
      }),
      { quota: 0, used: 0 },
    );

  const filtered = rows.filter(({ permit, status: s }) => {
    const q = query.trim().toLowerCase();

    if (
      q &&
      ![
        permit.permitNo,
        permit.licenceNo,
        permit.site,
        ...permit.species,
        ...permit.lots,
      ].some((v) => v.toLowerCase().includes(q))
    ) {
      return false;
    }

    if (quick === 'ACTIVE' && s !== 'ACTIVE') return false;
    if (quick === 'EXPIRING' && s !== 'EXPIRING') return false;
    if (quick === 'BLOCKED' && !blocksFelling(s)) return false;
    if (quick === 'PENDING' && s !== 'PENDING') return false;
    if (status && s !== status) return false;
    if (species && !permit.species.includes(species)) return false;

    return true;
  });

  const allSpecies = [...new Set(permits.flatMap((p) => p.species))].sort();
  const hasFilters = Boolean(query || status || species || quick !== 'ALL');

  const clear = () => {
    setQuery('');
    setStatus('');
    setSpecies('');
    setQuick('ALL');
  };

  const toggleQuick = (value: QuickFilter) =>
    setQuick((current) => (current === value ? 'ALL' : value));

  const open = (next: Popup) => {
    setMessage('');
    setPopup(next);
  };

  const close = () => setPopup(null);

  const saved = (permit: FellingPermit, key: string) => {
    replace(permit);
    setMessage(t(key, { ref: permit.permitNo }));
  };

  function actionsFor(permit: FellingPermit): RowMenuItem[] {
    const items: RowMenuItem[] = [
      {
        label: t('common.view'),
        icon: 'eye',
        onSelect: () => open({ kind: 'view', permit }),
      },
    ];

    if (canEdit && isEditable(permit)) {
      items.push({
        label: t('common.edit'),
        icon: 'edit',
        onSelect: () => router.push(editPermitHref(permit.id)),
      });
    }

    if (canEdit && canAmend(permit)) {
      items.push({
        label: t('fellingPermit.amend.action'),
        icon: 'sliders',
        onSelect: () => open({ kind: 'amend', permit }),
      });
    }

    if (canApprove && permit.status === 'PENDING') {
      items.push(
        {
          label: t('common.approve'),
          icon: 'check',
          onSelect: () => open({ kind: 'approve', permit }),
        },
        {
          label: t('common.reject'),
          icon: 'blocked',
          danger: true,
          onSelect: () => open({ kind: 'reject', permit }),
        },
      );
    }

    if (canApprove && permit.status === 'ACTIVE') {
      items.push({
        label: t('fellingPermit.suspend.action'),
        icon: 'blocked',
        danger: true,
        onSelect: () => open({ kind: 'suspend', permit }),
      });
    }

    if (canApprove && permit.status === 'SUSPENDED') {
      items.push({
        label: t('fellingPermit.reinstate.action'),
        icon: 'refresh',
        onSelect: () => open({ kind: 'reinstate', permit }),
      });
    }

    return items;
  }

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[
          {
            label: t('fellingPermit.breadcrumb'),
            href: '/licence-permit/company-licence',
          },
          { label: t('fellingPermit.title') },
        ]}
        title={t('fellingPermit.title')}
        description={t('fellingPermit.description')}
        actions={
          canCreate && (
            <Link href={NEW_PERMIT_HREF} className={buttonClassName()}>
              <Icon name="plus" /> {t('fellingPermit.new')}
            </Link>
          )
        }
      />

      <StatTiles
        label={t('ui.summary')}
        tiles={[
          {
            id: 'active',
            label: t('fellingPermit.kpi.active'),
            value: count((s) => s === 'ACTIVE' || s === 'EXPIRING'),
            progress: {
              value: activeQuota.used,
              max: activeQuota.quota,
              label: t('fellingPermit.kpi.activeUsed'),
            },
            hint: t('fellingPermit.kpi.activeLeft', {
              volume: formatNumber(
                Math.max(
                  0,
                  remainingQuota(activeQuota.quota, activeQuota.used),
                ),
                locale,
                1,
              ),
            }),
            tone: 'ok',
            onClick: () => toggleQuick('ACTIVE'),
            active: quick === 'ACTIVE',
          },
          {
            id: 'expiring',
            label: t('fellingPermit.kpi.expiring'),
            value: count((s) => s === 'EXPIRING'),
            tone: 'warn',
            onClick: () => toggleQuick('EXPIRING'),
            active: quick === 'EXPIRING',
          },
          {
            id: 'blocked',
            label: t('fellingPermit.kpi.blocked'),
            value: count(blocksFelling),
            hint: t('fellingPermit.kpi.blockedHint'),
            tone: 'crit',
            onClick: () => toggleQuick('BLOCKED'),
            active: quick === 'BLOCKED',
          },
          {
            id: 'pending',
            label: t('fellingPermit.kpi.pending'),
            value: count((s) => s === 'PENDING'),
            onClick: () => toggleQuick('PENDING'),
            active: quick === 'PENDING',
          },
        ]}
      />

      <div aria-live="polite" className={styles.message}>
        {flash && <Callout tone="ok">{flash}</Callout>}
      </div>

      <FilterBar
        search={{
          label: t('common.search'),
          value: query,
          onChange: setQuery,
          placeholder: t('fellingPermit.searchHint'),
        }}
        onClear={hasFilters ? clear : undefined}
        clearLabel={t('ui.clearFilters')}
        summary={
          !loading &&
          t('ui.showing', {
            count: filtered.length,
            total: permits.length,
          })
        }
      >
        <div className={styles.filterPair}>
          <SelectField
            label={t('fellingPermit.field.status')}
            value={status}
            placeholder={t('common.all')}
            onChange={(e) =>
              setStatus(e.target.value as PermitDisplayStatus | '')
            }
            options={(Object.keys(STATUS_TONE) as PermitDisplayStatus[]).map(
              (s) => ({
                value: s,
                label: t(`fellingPermit.status.${s}`),
              }),
            )}
          />

          <SelectField
            label={t('fellingPermit.field.species')}
            value={species}
            placeholder={t('common.all')}
            onChange={(e) => setSpecies(e.target.value)}
            options={allSpecies.map((s) => ({
              value: s,
              label: s,
            }))}
          />
        </div>
      </FilterBar>

      {loading && (
        <p className={styles.muted}>{t('common.loading')}</p>
      )}

      {Boolean(error) && (
        <Callout tone="crit">{t('common.loadError')}</Callout>
      )}

      {!loading && !error && filtered.length === 0 && (
        <EmptyState
          icon="file"
          title={permits.length ? t('ui.noMatch') : t('fellingPermit.empty')}
          text={
            permits.length
              ? t('ui.noMatchHint')
              : t('fellingPermit.emptyHint')
          }
        />
      )}

      {!loading && !error && filtered.length > 0 && (
        <DataTable
          caption={t('fellingPermit.title')}
          minWidth={960}
        >
          <thead>
            <tr>
              <th scope="col">{t('fellingPermit.field.permitNo')}</th>
              <th scope="col">{t('fellingPermit.field.site')}</th>
              <th scope="col">{t('fellingPermit.field.species')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('fellingPermit.field.quota')}
              </th>
              <th scope="col">{t('fellingPermit.field.used')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('fellingPermit.field.remaining')}
              </th>
              <th scope="col">{t('fellingPermit.field.validUntil')}</th>
              <th scope="col">{t('fellingPermit.field.status')}</th>
              <th scope="col">
                <span className="sr-only">
                  {t('common.actions')}
                </span>
              </th>
            </tr>
          </thead>

          <tbody>
            {filtered.map(({ permit, status: s }) => (
              <tr
                key={permit.id}
                className={
                  blocksFelling(s)
                    ? tableStyles.rowCrit
                    : s === 'EXPIRING'
                      ? tableStyles.rowWarn
                      : s === 'ACTIVE'
                        ? tableStyles.rowOk
                        : undefined
                }
              >
                <td>
                  <button
                    type="button"
                    className={tableStyles.ref}
                    onClick={() => open({ kind: 'view', permit })}
                  >
                    {permit.permitNo}
                  </button>
                  <span className={tableStyles.sub}>
                    {permit.licenceNo}
                  </span>
                </td>

                <td>
                  <span className={tableStyles.strong}>
                    {permit.site}
                  </span>
                  <span className={tableStyles.sub}>
                    {permit.lots.join(', ')}
                  </span>
                </td>

                <td>{permit.species.join(', ') || '-'}</td>

                <td className={tableStyles.num}>
                  {formatNumber(permit.quotaM3, locale, 3)}
                </td>

                <td>
                  <Meter
                    value={permit.usedM3}
                    max={permit.quotaM3}
                    label={t('fellingPermit.usedOf', {
                      ref: permit.permitNo,
                    })}
                  />
                </td>

                <td className={tableStyles.num}>
                  {formatNumber(
                    Math.max(
                      0,
                      remainingQuota(permit.quotaM3, permit.usedM3),
                    ),
                    locale,
                    3,
                  )}
                </td>

                <td>
                  {permit.validUntil
                    ? formatDate(permit.validUntil, locale)
                    : '-'}
                </td>

                <td>
                  <Badge tone={STATUS_TONE[s]}>
                    {t(`fellingPermit.status.${s}`)}
                  </Badge>
                </td>

                <td className={tableStyles.actions}>
                  <RowMenu
                    label={t('common.moreActions', {
                      name: permit.permitNo,
                    })}
                    items={actionsFor(permit)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <p className={styles.rule}>{t('fellingPermit.ruleNote')}</p>

      {popup?.kind === 'view' && (
        <PermitDetailsDialog
          permit={popup.permit}
          status={displayStatus(popup.permit, today)}
          onClose={close}
          onAmend={
            canEdit && canAmend(popup.permit)
              ? () =>
                  open({
                    kind: 'amend',
                    permit: popup.permit,
                  })
              : undefined
          }
          editHref={
            canEdit && isEditable(popup.permit)
              ? editPermitHref(popup.permit.id)
              : undefined
          }
        />
      )}

      {popup?.kind === 'amend' && (
        <AmendQuotaDialog
          permit={popup.permit}
          onClose={close}
          onSaved={(p) =>
            saved(p, 'fellingPermit.amend.savedMsg')
          }
        />
      )}

      {(popup?.kind === 'approve' || popup?.kind === 'reject') && (
        <ConfirmDialog
          open
          onClose={close}
          title={t(
            popup.kind === 'approve'
              ? 'fellingPermit.approveTitle'
              : 'fellingPermit.rejectTitle',
            { ref: popup.permit.permitNo },
          )}
          description={t(
            popup.kind === 'approve'
              ? 'fellingPermit.approveText'
              : 'fellingPermit.rejectText',
          )}
          confirmLabel={t(
            popup.kind === 'approve'
              ? 'common.approve'
              : 'common.reject',
          )}
          tone={popup.kind === 'approve' ? 'primary' : 'danger'}
          reason={
            popup.kind === 'approve'
              ? { label: t('fellingPermit.decisionNote') }
              : { label: t('common.reason'), required: true }
          }
          onConfirm={async (reason) => {
            const updated = await decideFellingPermit(
              popup.permit.id,
              popup.kind === 'approve' ? 'ACTIVE' : 'REJECTED',
              reason,
            );

            saved(
              updated,
              popup.kind === 'approve'
                ? 'fellingPermit.approvedMsg'
                : 'fellingPermit.rejectedMsg',
            );
          }}
        />
      )}

      {(popup?.kind === 'suspend' || popup?.kind === 'reinstate') && (
        <ConfirmDialog
          open
          onClose={close}
          title={t(`fellingPermit.${popup.kind}.title`, {
            ref: popup.permit.permitNo,
          })}
          description={t(`fellingPermit.${popup.kind}.text`)}
          confirmLabel={t(`fellingPermit.${popup.kind}.action`)}
          tone={popup.kind === 'suspend' ? 'danger' : 'primary'}
          reason={{
            label: t('common.reason'),
            required: true,
          }}
          onConfirm={async (reason) => {
            const updated = await setPermitSuspended(
              popup.permit.id,
              popup.kind === 'suspend',
              reason,
            );

            saved(
              updated,
              `fellingPermit.${popup.kind}.savedMsg`,
            );
          }}
        />
      )}
    </PageBody>
  );
}