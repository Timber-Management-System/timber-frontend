'use client';

/**
 * FR-56 · S-12.1 Notification centre (and S-21.8 on a phone): everything sent to the signed-in user,
 * with filters, mark as read and a link to the page that deals with each one.
 * Everyone can open this page; it only shows their own notifications.
 */
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { SelectField } from '@/shared/components/ui/SelectField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useNotifications } from '../hooks/useNotifications';
import { timeAgo } from '../schemas/time';
import { NOTIFICATION_MODULES, type NotificationLevel } from '../types/notification.types';

import styles from './NotificationCentrePage.module.css';
import { NotificationsNav } from './NotificationsNav';

type Filter = 'all' | 'unread' | 'critical';

const ICON: Record<NotificationLevel, IconName> = { critical: 'blocked', warn: 'warning', ok: 'check', info: 'info' };
const TONE: Record<NotificationLevel, BadgeTone> = { critical: 'crit', warn: 'warn', ok: 'ok', info: 'neutral' };
const PAGE_SIZE = 8;

export function NotificationCentrePage() {
  const t = useT();
  const { items, loading, error, markRead } = useNotifications();
  const [filter, setFilter] = useState<Filter>('all');
  const [module, setModule] = useState('');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const unread = items.filter((n) => !n.read);
  const critical = unread.filter((n) => n.level === 'critical').length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(
      (n) =>
        (filter === 'all' || (filter === 'unread' ? !n.read : n.level === 'critical')) &&
        (!module || n.module === module) &&
        (!q || `${n.title} ${n.message}`.toLowerCase().includes(q)),
    );
  }, [items, filter, module, query]);

  const shown = filtered.slice(0, visibleCount);

  const counts: Record<Filter, number> = {
    all: items.length,
    unread: unread.length,
    critical: items.filter((n) => n.level === 'critical').length,
  };

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('admin.title') }, { label: t('notifications.title') }]}
        title={t('notifications.title')}
        description={
          unread.length === 0
            ? t('notifications.caughtUp')
            : critical
              ? t('notifications.unreadCritical', { count: unread.length, critical })
              : t('notifications.unread', { count: unread.length })
        }
        actions={
          <>
            <Link href="/audit-admin/notifications/preferences" className={buttonClassName({ variant: 'secondary' })}>
              <Icon name="sliders" size={16} />
              {t('notifications.prefs.tab')}
            </Link>
            <Button
              variant="secondary"
              disabled={unread.length === 0}
              leftIcon={<Icon name="check" size={16} />}
              onClick={() => markRead('all')}
            >
              {t('notifications.markAllRead')}
            </Button>
          </>
        }
      />

      <NotificationsNav />

      <FilterBar
        search={{
          label: t('common.search'),
          value: query,
          onChange: (value) => {
            setQuery(value);
            setVisibleCount(PAGE_SIZE);
          },
          placeholder: t('notifications.centre.searchPlaceholder'),
        }}
        activeCount={(module ? 1 : 0) + (filter !== 'all' ? 1 : 0)}
        onClear={
          module || query || filter !== 'all'
            ? () => {
                setModule('');
                setQuery('');
                setFilter('all');
                setVisibleCount(PAGE_SIZE);
              }
            : undefined
        }
        clearLabel={t('ui.clearFilters')}
      >
        <div className={styles.tabs} role="group" aria-label={t('notifications.filter')} data-fit="content">
          {(['all', 'unread', 'critical'] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => {
                setFilter(f);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              {t(`notifications.tabs.${f}`)} <span className={styles.tabCount}>{counts[f]}</span>
            </button>
          ))}
        </div>
        <SelectField
          label={t('notifications.centre.module')}
          value={module}
          placeholder={t('common.all')}
          options={NOTIFICATION_MODULES.filter((m) => items.some((n) => n.module === m)).map((m) => ({
            value: m,
            label: t(`notifications.modules.${m}`),
          }))}
          onChange={(e) => {
            setModule(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
        />
      </FilterBar>

      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {loading && <p className={styles.muted}>{t('common.loading')}</p>}

      {!loading && !error && (
        <section className={styles.card} aria-label={t('notifications.title')}>
          {shown.length === 0 ? (
            <p className={styles.empty}>
              <Icon name="inbox" size={28} />
              <span>{query || module ? t('notifications.centre.noMatches') : t(`notifications.empty.${filter}`)}</span>
            </p>
          ) : (
            <ul className={styles.list} aria-live="polite">
              {shown.map((n) => (
                <li key={n.id} className={[styles.row, !n.read && styles.unread].filter(Boolean).join(' ')}>
                  <span className={[styles.icon, styles[n.level]].join(' ')} aria-hidden="true">
                    <Icon name={ICON[n.level]} size={18} />
                  </span>
                  <div className={styles.body}>
                    <div className={styles.titleLine}>
                      <b>{n.title}</b>
                      {!n.read && <span className="sr-only">{t('notifications.unreadMark')}</span>}
                      <Badge tone={TONE[n.level]}>{t(`notifications.level.${n.level}`)}</Badge>
                      <span className={styles.module}>{t(`notifications.modules.${n.module}`)}</span>
                    </div>
                    <p className={styles.message}>{n.message}</p>
                    <div className={styles.meta}>
                      <time dateTime={n.createdAt}>{timeAgo(n.createdAt, t)}</time>
                      {n.href && (
                        <Link
                          href={n.href}
                          className={styles.open}
                          onClick={() => {
                            if (!n.read) markRead([n.id]);
                          }}
                        >
                          {t('notifications.centre.open')}
                          <span className="sr-only">: {n.title}</span>
                        </Link>
                      )}
                    </div>
                  </div>
                  {!n.read && (
                    <button type="button" className={styles.markRead} onClick={() => markRead([n.id])}>
                      {t('notifications.centre.markRead')}
                      <span className="sr-only">: {n.title}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {filtered.length > shown.length && (
            <div className={styles.more}>
              <Button variant="secondary" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>
                {t('notifications.centre.showMore', { count: filtered.length - shown.length })}
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
