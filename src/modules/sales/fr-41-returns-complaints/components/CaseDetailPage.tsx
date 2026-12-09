'use client';

/**
 * FR-41 · S-23.2 Case detail. One page per return / complaint, with the step it is at on top and
 * only the action for that step below it:
 *
 *   S-23.4 Inspection (yard, works on a phone)   →   S-23.5 Resolution & credit note
 *   →   S-23.6 Approve (someone else, BR-07)     →   close
 *
 * The conversation keeps replies to the customer (shown in the portal) apart from internal notes.
 */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Icon } from '@/shared/components/ui/Icon';
import { Stepper } from '@/shared/components/ui/Stepper';
import { companyToday, toCompanyDate } from '@/shared/lib/dates';
import { formatDate, formatLkr, formatM3, formatTime } from '@/shared/lib/format';
import type { LedgerCase } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { closeCase, decideResolution, rejectClaim } from '../api/returns.api';
import { useCaseAccess } from '../hooks/useCaseAccess';
import { useReturns } from '../hooks/useReturns';
import { isLate } from '../utils/cases';

import { InspectionForm } from './InspectionForm';
import { MessageDialog } from './MessageDialog';
import { ResolutionForm } from './ResolutionForm';
import styles from './Returns.module.css';
import { CASE_STATUS_TONE, CASE_TYPE_TONE, creditNoteHref, RETURNS_LIST } from './status';

type Popup = 'reply' | 'note' | 'reject' | 'close' | 'approve' | 'deny' | null;

const STEPS = ['RAISED', 'INSPECTED', 'RESOLUTION', 'APPROVED', 'CLOSED'] as const;

/** How far along the case is, for the step indicator. */
function stepIndex(c: LedgerCase): number {
  if (c.status === 'CLOSED') return 4;
  if (c.status === 'RESOLVED' || c.status === 'REJECTED') return 3;
  if (c.status === 'AWAITING_APPROVAL') return 2;
  if (c.status === 'OPEN') return c.inspection ? 2 : 1;
  return 1; // INSPECTION
}

export function CaseDetailPage({ caseId }: { caseId: string }) {
  return (
    <Suspense>
      <CaseDetail caseId={caseId} />
    </Suspense>
  );
}

function CaseDetail({ caseId }: { caseId: string }) {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const created = useSearchParams().get('created') === '1';
  const { data, error, reload } = useReturns();
  const access = useCaseAccess();
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');
  const lkr = (n: number) => formatLkr(n, locale);

  const c = data?.cases.find((x) => x.id === caseId);
  if (error || (data && !c)) {
    return (
      <PageBody narrow>
        <Callout tone="crit">{t('returns.notFound')}</Callout>
      </PageBody>
    );
  }
  if (!data || !c) return <PageBody>{t('common.loading')}</PageBody>;

  const customer = data.customers.find((x) => x.code === c.customerCode);
  const invoice = data.invoices.find((i) => i.id === c.invoiceId);
  const creditNote = data.creditNotes.find((n) => n.id === c.resolution?.creditNoteId);
  const claimedM3 = c.items.reduce((s, i) => s + i.quantityM3, 0);
  const late = isLate(c, today);
  const canDecide = c.status === 'AWAITING_APPROVAL' && access.canApprove(c) && !access.isOwnProposal(c);

  const done = (text: string) => {
    setMessage(text);
    reload();
  };
  const close = () => setPopup(null);

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('returns.title'), href: RETURNS_LIST }, { label: c.ref }]}
        title={`${c.ref} · ${customer?.name ?? c.customerCode}`}
        description={t(`returns.category.${c.category}`)}
        actions={
          <>
            <Link href={RETURNS_LIST} className={buttonClassName({ variant: 'ghost' })}>
              <Icon name="arrowLeft" /> {t('common.back')}
            </Link>
            {access.canUpdate && c.status !== 'CLOSED' && (
              <Button variant="secondary" leftIcon={<Icon name="mail" />} onClick={() => setPopup('reply')}>
                {t('returns.reply.action')}
              </Button>
            )}
            {access.canUpdate && (c.status === 'RESOLVED' || c.status === 'REJECTED') && (
              <Button leftIcon={<Icon name="check" />} onClick={() => setPopup('close')}>
                {t('returns.close.action')}
              </Button>
            )}
          </>
        }
      />

      <div aria-live="polite" className={styles.message}>
        {(message || created) && <Callout tone="ok">{message || t('returns.createdMsg', { ref: c.ref })}</Callout>}
      </div>

      <Stepper
        steps={STEPS.map((step) => t(`returns.step.${step}`))}
        current={c.status === 'CLOSED' ? STEPS.length : stepIndex(c)}
        label={t('common.progress')}
        completedLabel={t('common.completed')}
      />

      <div className={styles.twoCols}>
        <div className={styles.stack}>
          <section className={styles.panel} aria-labelledby="case-details">
            <h2 id="case-details" className={styles.h3}>
              {t('returns.detail.title')}
            </h2>
            <DetailList
              columns={2}
              items={[
                {
                  label: t('returns.field.type'),
                  value: <Badge tone={CASE_TYPE_TONE[c.type]}>{t(`returns.type.${c.type}`)}</Badge>,
                },
                {
                  label: t('returns.field.status'),
                  value: <Badge tone={CASE_STATUS_TONE[c.status]}>{t(`returns.status.${c.status}`)}</Badge>,
                },
                {
                  label: t('returns.field.raised'),
                  value: `${formatDate(toCompanyDate(c.raisedAt), locale)} · ${t(`returns.channel.${c.channel}`)}`,
                },
                {
                  label: t('returns.field.dueBy'),
                  value: (
                    <span className={late ? styles.critText : undefined}>
                      {formatDate(c.dueBy, locale)}
                      {late && ` · ${t('returns.late')}`}
                    </span>
                  ),
                },
                { label: t('returns.field.invoice'), value: invoice?.number ?? '—' },
                { label: t('returns.field.order'), value: c.orderRef ?? '—' },
                { label: t('returns.field.assigned'), value: c.assignedTo ?? '—' },
                {
                  label: t('returns.field.contact'),
                  value: customer ? `${customer.contactName} · ${customer.phone}` : '—',
                },
              ]}
            />
            <p className={styles.quote}>{c.description}</p>
            {c.items.length > 0 && (
              <div className={styles.lines}>
                <table className={styles.linesTable}>
                  <caption className="sr-only">{t('returns.detail.items')}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('returns.field.item')}</th>
                      <th scope="col" className={styles.num}>
                        {t('returns.field.returning')}
                      </th>
                      <th scope="col" className={styles.num}>
                        {t('returns.field.value')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.items.map((i) => (
                      <tr key={i.description}>
                        <td>{i.description}</td>
                        <td className={styles.num}>{formatM3(i.quantityM3, locale)}</td>
                        <td className={styles.num}>{lkr(i.quantityM3 * i.unitPrice)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {c.status === 'INSPECTION' && (
            <section className={styles.panel} aria-labelledby="inspection">
              <h2 id="inspection" className={styles.h3}>
                {t('returns.inspection.title')}
              </h2>
              {access.canInspect ? (
                <InspectionForm
                  caseItem={c}
                  claimedM3={claimedM3}
                  actor={access.actor}
                  onSaved={() => done(t('returns.inspection.savedMsg'))}
                />
              ) : (
                <Callout tone="info">{t('returns.inspection.waiting')}</Callout>
              )}
              {access.canUpdate && (
                <p>
                  <Button variant="ghost" size="sm" onClick={() => setPopup('reject')}>
                    {t('returns.rejectClaim.action')}
                  </Button>
                </p>
              )}
            </section>
          )}

          {c.inspection && (
            <section className={styles.panel} aria-labelledby="inspection-result">
              <h2 id="inspection-result" className={styles.h3}>
                {t('returns.inspection.result')}
              </h2>
              <DetailList
                columns={2}
                items={[
                  {
                    label: t('returns.inspection.accepted'),
                    value: `${formatM3(c.inspection.acceptedM3, locale)} / ${formatM3(claimedM3, locale)}`,
                  },
                  {
                    label: t('returns.inspection.condition'),
                    value: t(`returns.condition.${c.inspection.condition}`),
                  },
                  {
                    label: t('returns.inspection.by'),
                    value: `${c.inspection.inspectedBy} · ${formatDate(toCompanyDate(c.inspection.inspectedAt), locale)}`,
                  },
                  {
                    label: t('returns.stock.label'),
                    value: c.inspection.stockMovementId ? (
                      <Link href="/inventory/stock-movements">
                        {t('returns.stock.posted', { id: c.inspection.stockMovementId })}
                      </Link>
                    ) : (
                      t(`returns.stock.${c.inspection.condition}`)
                    ),
                  },
                ]}
              />
              {c.inspection.notes && <p className={styles.quote}>{c.inspection.notes}</p>}
            </section>
          )}

          {c.status === 'OPEN' && (
            <section className={styles.panel} aria-labelledby="resolution">
              <h2 id="resolution" className={styles.h3}>
                {t('returns.resolution.title')}
              </h2>
              {c.resolution?.status === 'REJECTED' && (
                <Callout tone="warn">
                  {t('returns.resolution.wasRejected', { by: c.resolution.decidedBy ?? '' })}
                </Callout>
              )}
              {access.canUpdate ? (
                <ResolutionForm
                  caseItem={c}
                  ledger={data}
                  actor={access.actor}
                  onSaved={(updated) =>
                    done(
                      t(
                        updated.status === 'AWAITING_APPROVAL'
                          ? 'returns.resolution.sentMsg'
                          : 'returns.resolution.resolvedMsg',
                        {
                          ref: updated.ref,
                        },
                      ),
                    )
                  }
                />
              ) : (
                <Callout tone="info">{t('returns.resolution.waiting')}</Callout>
              )}
              {access.canUpdate && (
                <p>
                  <Button variant="ghost" size="sm" onClick={() => setPopup('reject')}>
                    {t('returns.rejectClaim.action')}
                  </Button>
                </p>
              )}
            </section>
          )}

          {c.resolution && c.status !== 'OPEN' && (
            <section className={styles.panel} aria-labelledby="resolution-result">
              <h2 id="resolution-result" className={styles.h3}>
                {t('returns.resolution.title')}
              </h2>
              <DetailList
                columns={2}
                items={[
                  { label: t('returns.resolution.type'), value: t(`returns.resolutionType.${c.resolution.type}`) },
                  {
                    label: t('returns.resolution.approval'),
                    value:
                      t(`returns.approval.${c.resolution.status}`) +
                      (c.resolution.decidedBy ? ` · ${c.resolution.decidedBy}` : ''),
                  },
                  { label: t('returns.resolution.proposedBy'), value: c.resolution.requestedBy },
                  {
                    label: t('returns.resolution.creditNote'),
                    value: creditNote ? (
                      <Link className={styles.nameLink} href={creditNoteHref(creditNote.id)}>
                        {creditNote.number} · {lkr(creditNote.amount)}
                      </Link>
                    ) : (
                      '—'
                    ),
                  },
                ]}
              />
              <p className={styles.quote}>{c.resolution.note}</p>
              {c.status === 'AWAITING_APPROVAL' &&
                (canDecide ? (
                  <div className={styles.formActions}>
                    <Button variant="ghost" onClick={() => setPopup('deny')}>
                      {t('common.reject')}
                    </Button>
                    <Button leftIcon={<Icon name="check" />} onClick={() => setPopup('approve')}>
                      {t('returns.approve.action')}
                    </Button>
                  </div>
                ) : (
                  <Callout tone="info">
                    {access.isOwnProposal(c) ? t('rules.br07.selfApproval') : t('returns.approve.waiting')}
                  </Callout>
                ))}
            </section>
          )}
        </div>

        <section className={styles.panel} aria-labelledby="conversation">
          <div className={styles.panelHead}>
            <h2 id="conversation" className={styles.h3}>
              {t('returns.thread.title')}
            </h2>
            {access.canUpdate && (
              <Button variant="ghost" size="sm" onClick={() => setPopup('note')}>
                {t('returns.note.action')}
              </Button>
            )}
          </div>
          {c.messages.length === 0 ? (
            <p className={styles.muted}>{t('returns.thread.empty')}</p>
          ) : (
            <ul className={styles.thread}>
              {c.messages.map((m, i) => (
                <li key={`${m.at}-${i}`} className={m.external ? styles.msgExternal : styles.msgInternal}>
                  <div className={styles.timelineHead}>
                    <span>{m.by}</span>
                    <span className={styles.muted}>
                      {formatDate(toCompanyDate(m.at), locale)} {formatTime(m.at, locale)}
                    </span>
                  </div>
                  <p>{m.text}</p>
                  <span className={styles.msgTag}>
                    {t(m.external ? 'returns.thread.external' : 'returns.thread.internal')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className={styles.rule}>{t('returns.ruleNote')}</p>

      {(popup === 'reply' || popup === 'note') && (
        <MessageDialog
          caseItem={c}
          external={popup === 'reply'}
          email={customer?.contactEmail ?? ''}
          actor={access.actor}
          onClose={close}
          onSaved={() => done(t(popup === 'reply' ? 'returns.reply.sentMsg' : 'returns.note.savedMsg'))}
        />
      )}
      {popup === 'reject' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('returns.rejectClaim.title', { ref: c.ref })}
          description={t('returns.rejectClaim.text')}
          confirmLabel={t('returns.rejectClaim.action')}
          tone="danger"
          reason={{ label: t('returns.rejectClaim.reason'), required: true, hint: t('returns.reasonHint') }}
          errorText={t('returns.errors.REASON_REQUIRED')}
          onConfirm={async (reason) => {
            await rejectClaim(c.id, reason, access.actor);
            done(t('returns.rejectClaim.doneMsg', { ref: c.ref }));
          }}
        />
      )}
      {popup === 'close' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('returns.close.title', { ref: c.ref })}
          description={t('returns.close.text')}
          confirmLabel={t('returns.close.action')}
          onConfirm={async () => {
            await closeCase(c.id);
            done(t('returns.close.doneMsg', { ref: c.ref }));
          }}
        />
      )}
      {(popup === 'approve' || popup === 'deny') && c.resolution && (
        <ConfirmDialog
          open
          onClose={close}
          title={t(popup === 'approve' ? 'returns.approve.title' : 'returns.approve.denyTitle', { ref: c.ref })}
          description={
            c.resolution.type === 'CREDIT_NOTE'
              ? t('returns.approve.creditText', { amount: lkr(c.resolution.amount), invoice: invoice?.number ?? '' })
              : t('returns.approve.stockText', {
                  type: t(`returns.resolutionType.${c.resolution.type}`),
                  condition: c.inspection ? t(`returns.condition.${c.inspection.condition}`) : '—',
                })
          }
          confirmLabel={t(popup === 'approve' ? 'returns.approve.action' : 'common.reject')}
          tone={popup === 'approve' ? 'primary' : 'danger'}
          reason={{
            label: t(popup === 'approve' ? 'returns.approve.note' : 'common.reason'),
            required: popup === 'deny',
            hint: popup === 'deny' ? t('returns.reasonHint') : undefined,
          }}
          errorText={t('returns.approve.error')}
          onConfirm={async (note) => {
            const updated = await decideResolution(c.id, popup === 'approve' ? 'APPROVED' : 'REJECTED', note, {
              ...access.actor,
              canApprove: access.canApprove(c),
            });
            done(
              t(updated.status === 'RESOLVED' ? 'returns.approve.approvedMsg' : 'returns.approve.deniedMsg', {
                ref: c.ref,
              }),
            );
          }}
        />
      )}
    </PageBody>
  );
}
