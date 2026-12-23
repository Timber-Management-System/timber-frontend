'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { TabPanel, Tabs } from '@/shared/components/ui/Tabs';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT, useTranslateOr, type Translator } from '@/web-requirements/wr-08-multi-language';

import { useGlobalSearch } from '../hooks/useGlobalSearch';
import type { DetailPart, SearchGroup, SearchResult } from '../types/search.types';
import { ALL_SECTIONS } from '../utils/match';
import styles from './GlobalSearchPage.module.css';

type TabId = 'all' | SearchGroup;
const TAB_PREFIX = 'search-tabs';
const SECTION_PREVIEW = 5;

const humanize = (code: string) => code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, ' ');

function detailText(parts: DetailPart[], t: Translator, locale: string): string {
  return parts
    .map((part) => {
      if (typeof part === 'string') return part;
      const values = Object.fromEntries(
        Object.entries(part.values ?? {}).map(([name, value]) => [
          name,
          typeof value === 'object' ? formatDate(value.date, locale) : value,
        ]),
      );
      return t(part.key, values);
    })
    .filter(Boolean)
    .join(' · ');
}

function ResultRow({ result }: { result: SearchResult }) {
  const t = useT();
  const tOr = useTranslateOr();
  const locale = useLocale();
  return (
    <li>
      <Link href={result.href} className={styles.row}>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>
            <span className={styles.code}>{result.code}</span>
            {result.title ? <> · {result.title}</> : null}
          </span>
          <span className={styles.rowDetail}>{detailText(result.detail, t, locale)}</span>
        </span>
        {result.status ? (
          <Badge tone={result.status.tone}>
            {tOr(`search.status.${result.status.code}`, humanize(result.status.code))}
          </Badge>
        ) : null}
        <Icon name="chevronRight" size={16} className={styles.chevron} />
      </Link>
    </li>
  );
}

function Section({ title, results, preview }: { title: string; results: SearchResult[]; preview: boolean }) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const shown = preview && !expanded ? results.slice(0, SECTION_PREVIEW) : results;
  return (
    <section className={styles.section} aria-label={title}>
      <header className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {shown.length < results.length ? (
          <button type="button" className={styles.viewAll} onClick={() => setExpanded(true)}>
            {t('search.viewAll', { n: results.length })}
          </button>
        ) : null}
      </header>
      <ul className={styles.list}>
        {shown.map((result) => (
          <ResultRow key={result.id} result={result} />
        ))}
      </ul>
    </section>
  );
}

/** WR-03 · S-13.6 Global search results: one search over permits, trees, logs, trips, orders and customers. */
export function GlobalSearchPage() {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const query = (params.get('q') ?? '').trim();
  const tabParam = params.get('type');
  const [draft, setDraft] = useState(query);
  const [draftFor, setDraftFor] = useState(query);
  if (draftFor !== query) {
    // The top bar search changed the query: show it in this box too.
    setDraftFor(query);
    setDraft(query);
  }

  const { isLoading, loadError, failed, groups, matches, counts, recent, clearRecent, retry } = useGlobalSearch(query);
  const tab: TabId = (groups as readonly string[]).includes(tabParam ?? '') ? (tabParam as SearchGroup) : 'all';

  const go = (next: { q?: string; type?: TabId }) => {
    const search = new URLSearchParams();
    const q = next.q ?? query;
    const type = next.type ?? tab;
    if (q) search.set('q', q);
    if (type !== 'all') search.set('type', type);
    const qs = search.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    go({ q: draft.trim(), type: 'all' });
  };

  const groupLabel = (group: SearchGroup) => t(`search.group.${group}`);
  const tabs = [
    { id: 'all' as TabId, label: t('search.group.all'), count: matches.length },
    ...groups.map((group) => ({ id: group as TabId, label: groupLabel(group), count: counts[group] })),
  ];

  let body;
  if (!query) {
    body = (
      <div className={styles.start}>
        <EmptyState
          icon="search"
          title={t('search.startTitle')}
          text={t('search.startText')}
        />
        {recent.length > 0 ? (
          <section className={styles.recent} aria-label={t('search.recent')}>
            <header className={styles.sectionHead}>
              <h2 className={styles.sectionTitle}>{t('search.recent')}</h2>
              <button type="button" className={styles.viewAll} onClick={clearRecent}>
                {t('search.clearRecent')}
              </button>
            </header>
            <ul className={styles.chips}>
              {recent.map((item) => (
                <li key={item}>
                  <button type="button" className={styles.chip} onClick={() => go({ q: item, type: 'all' })}>
                    <Icon name="clock" size={14} />
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    );
  } else if (loadError) {
    body = (
      <EmptyState
        icon="warning"
        title={t('search.loadError')}
        action={
          <Button variant="secondary" onClick={retry}>
            {t('search.retry')}
          </Button>
        }
      />
    );
  } else if (isLoading) {
    body = (
      <p className={styles.loading} role="status">
        {t('search.loading')}
      </p>
    );
  } else if (groups.length === 0) {
    body = <EmptyState icon="search" title={t('search.noViewable')} text={t('search.noViewableHint')} />;
  } else {
    const inTab = tab === 'all' ? matches : matches.filter((result) => result.group === tab);
    body = (
      <>
        <Tabs
          label={t('search.tabs')}
          idPrefix={TAB_PREFIX}
          tabs={tabs}
          value={tab}
          onChange={(next) => go({ type: next })}
        />
        <TabPanel idPrefix={TAB_PREFIX} id={tab}>
          {inTab.length === 0 ? (
            <EmptyState
              icon="search"
              title={t('search.noResults', { q: query })}
              text={t('search.noResultsHint')}
            />
          ) : tab === 'all' ? (
            <div className={styles.sections}>
              {ALL_SECTIONS.map((section) => {
                const results = matches.filter((result) => section.groups.includes(result.group));
                return results.length ? (
                  <Section
                    key={section.id}
                    title={t(`search.section.${section.id}`)}
                    results={results}
                    preview
                  />
                ) : null;
              })}
            </div>
          ) : (
            <div className={styles.sections}>
              <Section title={groupLabel(tab)} results={inTab} preview={false} />
            </div>
          )}
        </TabPanel>
      </>
    );
  }

  return (
    <PageBody>
      <PageHeader
        title={query ? t('search.resultsFor', { q: query }) : t('search.title')}
        description={t('search.description')}
      />

      <form role="search" className={styles.form} onSubmit={submit}>
        <label className="sr-only" htmlFor="search-page-input">
          {t('search.inputLabel')}
        </label>
        <span className={styles.inputWrap}>
          <Icon name="search" size={16} className={styles.inputIcon} />
          <input
            id="search-page-input"
            type="search"
            className={styles.input}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('topbar.searchPlaceholder')}
            autoComplete="off"
            enterKeyHint="search"
          />
        </span>
        <Button type="submit">{t('search.submit')}</Button>
      </form>

      {failed.length > 0 && query ? (
        <Callout tone="warn">
          {t('search.partial', { groups: failed.map(groupLabel).join(', ') })}
        </Callout>
      ) : null}

      {body}

      <p className={styles.note}>
        <Icon name="info" size={14} />
        {t('search.note')}
      </p>
    </PageBody>
  );
}
