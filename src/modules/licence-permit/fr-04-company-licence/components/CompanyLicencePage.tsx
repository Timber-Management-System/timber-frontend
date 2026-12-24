'use client';

import { useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useCompanyLicences, type StatusFilter } from '../hooks/useCompanyLicences';
import { LICENCE_TYPES, type CompanyLicence } from '../types/companyLicence';

import { LicenceDetailDialog } from './LicenceDetailDialog';
import { LicenceFormDialog, type LicenceFormMode } from './LicenceFormDialog';
import styles from './CompanyLicence.module.css';
import { LicenceStatusBadge, daysLeftText } from './LicenceStatusBadge';

/**
 * FR-04 Company licences: the licences the company trades, saws and transports under.
 * The open licence and form live in the address (?licence=…&form=…), so browser Back closes them.
 * BR-06: an expired licence blocks new permits and transport; BR-09: corrections keep history.
 */
export function CompanyLicencePage() {
  const t = useT();
  const locale = useLocale();
  const canAdd = usePermission('licences-permits', 'C');
  const canEdit = usePermission('licences-permits', 'U');
  const data = useCompanyLicences();
  const { filters } = data;
  const [openId, setOpenId] = useUrlParam('licence');
  const [form, setForm] = useUrlParam('form');
  const [notice, setNotice] = useState<string | null>(null);

  const open = data.licences.find((l) => l.id === openId);
  const formMode = (['new', 'correct', 'renew'] as LicenceFormMode[]).find((m) => m === form);
  const needsAction = data.licences.filter((l) => l.status !== 'active');

  const showStatus = (status: StatusFilter) => filters.setStatus(filters.status === status ? '' : status);

  function exportCsv() {
    downloadCsv(
      'company-licences',
      [
        t('licences.field.number'),
        t('licences.field.type'),
        t('licences.field.authority'),
        t('licences.field.issued'),
        t('licences.field.expires'),
        t('licences.col.status'),
        t('licences.col.documents'),
      ],
      data.filtered.map((l) => [
        l.licenceNumber,
        t(`licences.type.${l.licenceType}`),
        l.issuingAuthority,
        formatDate(l.issueDate, locale),
        formatDate(l.expiryDate, locale),
        t(`licences.status.${l.status}`),
        l.documents.length,
      ]),
    );
  }

  const rowMenu = (licence: CompanyLicence) => (
    <RowMenu
      label={t('licences.actionsFor', { number: licence.licenceNumber })}
      items={[
        { label: t('common.view'), icon: 'eye', onSelect: () => setOpenId(licence.id) },
        ...(canEdit
          ? [
              {
                label: t('licences.action.renew'),
                icon: 'refresh' as const,
                onSelect: () => openForm(licence.id, 'renew'),
              },
              {
                label: t('licences.action.correct'),
                icon: 'edit' as const,
                onSelect: () => openForm(licence.id, 'correct'),
              },
            ]
          : []),
      ]}
    />
  );

  function openForm(id: string | null, mode: LicenceFormMode) {
    if (id && id !== openId) setOpenId(id, { replace: true });
    setForm(mode);
  }

  return (
    <PageBody>
      <PageHeader
        title={t('licences.title')}
        description={t('licences.description')}
        actions={
          canAdd && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => openForm(null, 'new')}>
              {t('licences.action.add')}
            </Button>
          )
        }
      />

      {!canEdit && (
        <div className={styles.notice}>
          <Callout tone="info">{t('licences.readOnly')}</Callout>
        </div>
      )}
      {notice && (
        <div className={styles.notice} aria-live="polite">
          <Callout tone="ok">{notice}</Callout>
        </div>
      )}

      <StatTiles
        label={t('ui.summary')}
        tiles={[
          {
            id: 'total',
            label: t('licences.kpi.total'),
            value: data.summary.total,
            icon: 'file',
            hint: t('licences.kpi.totalHint'),
            onClick: () => filters.setStatus(''),
            active: !filters.status,
          },
          {
            id: 'active',
            label: t('licences.kpi.active'),
            value: data.summary.active,
            tone: 'ok',
            icon: 'check',
            hint: t('licences.kpi.activeHint'),
            onClick: () => showStatus('active'),
            active: filters.status === 'active',
          },
          {
            id: 'soon',
            label: t('licences.kpi.soon'),
            value: data.summary.expiringSoon,
            tone: data.summary.expiringSoon ? 'warn' : 'neutral',
            icon: 'clock',
            hint: t('licences.kpi.soonHint'),
            onClick: () => showStatus('expiring-soon'),
            active: filters.status === 'expiring-soon',
          },
          {
            id: 'expired',
            label: t('licences.kpi.expired'),
            value: data.summary.expired,
            tone: data.summary.expired ? 'crit' : 'neutral',
            icon: 'blocked',
            hint: t('licences.kpi.expiredHint'),
            onClick: () => showStatus('expired'),
            active: filters.status === 'expired',
          },
        ]}
      />

      {needsAction.length > 0 && (
        <div className={styles.notice}>
          <Callout
            tone={needsAction.some((l) => l.status === 'expired') ? 'crit' : 'warn'}
            title={t('licences.attention', { count: needsAction.length })}
          >
            {needsAction
              .slice(0, 4)
              .map((l) => `${l.licenceNumber} · ${daysLeftText(t, l)}`)
              .join(' · ')}
          </Callout>
        </div>
      )}

      <FilterBar
        search={{
          label: t('common.search'),
          value: filters.search,
          onChange: filters.setSearch,
          placeholder: t('licences.searchHint'),
        }}
        activeCount={data.activeFilters}
        onClear={data.activeFilters || filters.search ? data.clearFilters : undefined}
        summary={t('ui.showing', { count: data.filtered.length, total: data.licences.length })}
        actions={
          <div className={styles.exportAction}>
            <Button
              variant="primary"
              rightIcon={<Icon name="download" />}
              onClick={exportCsv}
              disabled={!data.filtered.length}
            >
              {t('ui.exportCsv')}
            </Button>
          </div>
        }
      >
        <SelectField
          label={t('licences.col.status')}
          value={filters.status}
          onChange={(e) => filters.setStatus(e.target.value as StatusFilter)}
          options={[
            { value: '', label: t('licences.allStatuses') },
            ...(['active', 'expiring-soon', 'expired'] as const).map((s) => ({
              value: s,
              label: t(`licences.status.${s}`),
            })),
          ]}
        />
        <SelectField
          label={t('licences.field.type')}
          value={filters.type}
          onChange={(e) => filters.setType(e.target.value)}
          options={[
            { value: '', label: t('licences.allTypes') },
            ...LICENCE_TYPES.map((v) => ({ value: v, label: t(`licences.type.${v}`) })),
          ]}
        />
        <SelectField
          label={t('licences.field.authority')}
          value={filters.authority}
          onChange={(e) => filters.setAuthority(e.target.value)}
          options={[
            { value: '', label: t('licences.allAuthorities') },
            ...data.authorities.map((a) => ({ value: a, label: a })),
          ]}
        />
      </FilterBar>

      {data.loadFailed ? (
        <Callout tone="crit" title={t('common.loadError')}>
          <Button variant="secondary" size="sm" onClick={() => void data.reload()}>
            {t('status.error.retry')}
          </Button>
        </Callout>
      ) : data.loading ? (
        <p role="status">{t('common.loading')}</p>
      ) : (
        <DataTable
          caption={t('licences.title')}
          minWidth={860}
          empty={
            <EmptyState
              icon="file"
              title={data.licences.length ? t('ui.noMatch') : t('licences.empty')}
              text={data.licences.length ? t('ui.noMatchHint') : t('licences.emptyHint')}
            />
          }
        >
          <thead>
            <tr>
              <th scope="col">{t('licences.col.licence')}</th>
              <th scope="col">{t('licences.field.authority')}</th>
              <th scope="col">{t('licences.field.issued')}</th>
              <th scope="col">{t('licences.field.expires')}</th>
              <th scope="col">{t('licences.col.status')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('licences.col.documents')}
              </th>
              <th scope="col" className={tableStyles.actions}>
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.filtered.map((l) => (
              <tr
                key={l.id}
                className={
                  l.status === 'expired'
                    ? tableStyles.rowCrit
                    : l.status === 'expiring-soon'
                      ? tableStyles.rowWarn
                      : tableStyles.rowOk
                }
              >
                <td>
                  <button type="button" className={tableStyles.ref} onClick={() => setOpenId(l.id)}>
                    {l.licenceNumber}
                  </button>
                  <span className={tableStyles.sub}>{t(`licences.type.${l.licenceType}`)}</span>
                </td>
                <td>{l.issuingAuthority}</td>
                <td>{formatDate(l.issueDate, locale)}</td>
                <td>
                  <span className={tableStyles.strong}>{formatDate(l.expiryDate, locale)}</span>
                  <span className={tableStyles.sub}>{daysLeftText(t, l)}</span>
                </td>
                <td>
                  <LicenceStatusBadge licence={l} />
                </td>
                <td className={tableStyles.num}>{l.documents.length}</td>
                <td className={tableStyles.actions}>{rowMenu(l)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <p className={styles.ruleNote}>{t('licences.ruleNote')}</p>

      {open && !formMode && (
        <LicenceDetailDialog
          licence={open}
          canEdit={canEdit}
          onClose={() => setOpenId(null)}
          onCorrect={() => setForm('correct')}
          onRenew={() => setForm('renew')}
          onUpload={(file) => data.upload(open.id, file)}
        />
      )}

      {formMode && (formMode === 'new' ? canAdd : canEdit && open) && (
        <LicenceFormDialog
          key={`${formMode}-${open?.id ?? 'new'}`}
          mode={formMode}
          licence={formMode === 'new' ? undefined : open}
          existing={data.licences}
          onClose={() => setForm(null)}
          onSave={async (values, reason) => {
            const result =
              formMode === 'new'
                ? await data.add(values)
                : formMode === 'renew'
                  ? await data.renew(open!.id, { issueDate: values.issueDate, expiryDate: values.expiryDate }, reason)
                  : await data.correct(open!.id, values, reason);
            if (result.ok) {
              setForm(null);
              setNotice(t(`licences.saved.${formMode}`, { number: result.licence.licenceNumber }));
            }
            return result;
          }}
        />
      )}
    </PageBody>
  );
}