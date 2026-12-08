'use client';

/**
 * FR-41 · S-23.9 Credit note – print (WR-07). A credit note only counts once it is approved
 * (BR-07); until then the page says so and the document is marked as not valid.
 */
import Link from 'next/link';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { toCompanyDate } from '@/shared/lib/dates';
import { formatDate, formatLkr } from '@/shared/lib/format';
import { invoiceTotals, roundLkr } from '@/shared/types/sales-ledger';
import { PrintButton, PrintSheet } from '@/web-requirements/wr-07-printing';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useReturns } from '../hooks/useReturns';

import styles from './Returns.module.css';
import { caseHref, RETURNS_LIST } from './status';

export function CreditNoteDocumentPage({ creditNoteId }: { creditNoteId: string }) {
  const t = useT();
  const locale = useLocale();
  const { data, error } = useReturns();
  const lkr = (n: number) => formatLkr(n, locale);

  const note = data?.creditNotes.find((n) => n.id === creditNoteId);
  if (error || (data && !note)) {
    return (
      <PageBody narrow>
        <Callout tone="crit">{t('returns.notFound')}</Callout>
      </PageBody>
    );
  }
  if (!data || !note) return <PageBody>{t('common.loading')}</PageBody>;

  const customer = data.customers.find((c) => c.code === note.customerCode);
  const invoice = data.invoices.find((i) => i.id === note.invoiceId);
  const linkedCase = data.cases.find((c) => c.id === note.caseId);
  const taxRate = invoice?.taxRate ?? 0;
  const net = roundLkr(note.amount / (1 + taxRate / 100));
  const back = linkedCase ? caseHref(linkedCase.id) : RETURNS_LIST;

  return (
    <PageBody narrow>
      <PageHeader
        breadcrumb={[
          { label: t('returns.title'), href: RETURNS_LIST },
          ...(linkedCase ? [{ label: linkedCase.ref, href: caseHref(linkedCase.id) }] : []),
          { label: note.number },
        ]}
        title={t('returns.creditNote.pageTitle', { ref: note.number })}
        actions={
          <>
            <Link href={back} className={buttonClassName({ variant: 'ghost' })}>
              <Icon name="arrowLeft" /> {t('common.back')}
            </Link>
            <PrintButton label={t('ui.printOrPdf')} disabled={note.status !== 'APPROVED'} />
          </>
        }
      />
      {note.status !== 'APPROVED' && (
        <Callout tone={note.status === 'REJECTED' ? 'crit' : 'warn'}>
          {t(`returns.creditNote.not_${note.status}`)}
        </Callout>
      )}

      <PrintSheet title={note.number}>
        <header className={styles.docHeader}>
          <div>
            <p className={styles.docCompany}>{t('returns.doc.company')}</p>
            <p className={styles.muted}>{t('returns.doc.companyLine')}</p>
          </div>
          <div className={styles.docTitle}>
            <h2>{t('returns.creditNote.heading')}</h2>
            <p className={styles.mono}>{note.number}</p>
          </div>
        </header>
        <div className={styles.docMeta}>
          <div>
            <p className={styles.docLabel}>{t('returns.creditNote.to')}</p>
            <p className={styles.docStrong}>{customer?.name}</p>
            <p className={styles.muted}>{customer?.contactName}</p>
            <p className={styles.muted}>{customer?.contactEmail}</p>
          </div>
          <div>
            <p className={styles.docLabel}>{t('returns.field.date')}</p>
            <p className={styles.docStrong}>{formatDate(toCompanyDate(note.createdAt), locale)}</p>
            <p className={styles.muted}>
              {t('returns.creditNote.against', { invoice: invoice?.number ?? '—' })}
              {linkedCase && ` · ${linkedCase.ref}`}
            </p>
          </div>
        </div>
        <div className={styles.lines}>
          <table className={styles.linesTable}>
            <caption className="sr-only">{note.number}</caption>
            <thead>
              <tr>
                <th scope="col">{t('returns.creditNote.reason')}</th>
                <th scope="col" className={styles.num}>
                  {t('returns.field.value')}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{note.reason}</td>
                <td className={styles.num}>{lkr(net)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{t('returns.creditNote.vat', { rate: taxRate })}</th>
                <td className={styles.num}>{lkr(roundLkr(note.amount - net))}</td>
              </tr>
              <tr className={styles.totalRow}>
                <th scope="row">{t('returns.creditNote.total')}</th>
                <td className={styles.num}>{lkr(note.amount)}</td>
              </tr>
              {invoice && (
                <tr>
                  <th scope="row">{t('returns.creditNote.invoiceTotal', { invoice: invoice.number })}</th>
                  <td className={styles.num}>{lkr(invoiceTotals(invoice).total)}</td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>
        <p className={styles.docFoot}>
          {note.decidedBy
            ? t('returns.creditNote.approvedBy', { name: note.decidedBy, by: note.requestedBy })
            : t('returns.creditNote.requestedBy', { name: note.requestedBy })}
        </p>
      </PrintSheet>
    </PageBody>
  );
}
