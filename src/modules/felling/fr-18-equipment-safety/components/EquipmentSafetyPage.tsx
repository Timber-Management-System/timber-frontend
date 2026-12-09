'use client';

/**
 * FR-18 · Equipment, labour & safety (wireframes S-04.6, S-04.9, S-04.10, S-04.12).
 * One page with three tabs; the active tab is kept in the URL (?tab=equipment|labour|incidents).
 * The user and what they may do come from the login session (useFr18User).
 */
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useRef } from 'react';

import { PageBody, Stack } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { TabPanel, Tabs, type TabItem } from '@/shared/components/ui/Tabs';

import { useFr18User } from '../hooks/useFr18User';
import { useFr18T } from '../i18n/t';
import { canCreate, canView, isReadOnly } from '../permissions/fr18-permissions';

import type { RecordTabHandle } from './common/RecordListParts';
import { EquipmentUsageTab } from './equipment/EquipmentUsageTab';
import { SafetyIncidentsTab } from './incidents/SafetyIncidentsTab';
import { LabourRecordsTab } from './labour/LabourRecordsTab';

type TabId = 'equipment' | 'labour' | 'incidents';
const TAB_IDS: TabId[] = ['equipment', 'labour', 'incidents'];
const TAB_PREFIX = 'fr18';
/** The page's one primary button changes with the tab (docs/ux-guidelines.md section 2). */
const NEW_LABEL: Record<TabId, string> = {
  equipment: 'equipment.newRecord',
  labour: 'labour.newRecord',
  incidents: 'incidents.newRecord',
};

export function EquipmentSafetyPage() {
  const t = useFr18T();
  // useSearchParams needs a Suspense boundary so the route can still be pre-rendered.
  return (
    <PageBody>
      <Suspense fallback={<p>{t('common.loading')}</p>}>
        <EquipmentSafetyContent />
      </Suspense>
    </PageBody>
  );
}

function EquipmentSafetyContent() {
  const t = useFr18T();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, loading } = useFr18User();
  const tabRef = useRef<RecordTabHandle>(null);

  const requested = searchParams.get('tab');
  const active: TabId = TAB_IDS.includes(requested as TabId) ? (requested as TabId) : 'equipment';
  const tabs: TabItem<TabId>[] = TAB_IDS.map((id) => ({ id, label: t(`page.tabs.${id}`) }));

  function selectTab(id: TabId) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', id);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <Stack>
      <PageHeader
        breadcrumb={[{ label: t('page.module') }, { label: t('page.title') }]}
        title={t('page.title')}
        description={t('page.subtitle')}
        actions={
          user &&
          canCreate(user.access) && (
            <Button
              leftIcon={<Icon name={active === 'incidents' ? 'warning' : 'plus'} />}
              onClick={() => tabRef.current?.openNew()}
            >
              {t(NEW_LABEL[active])}
            </Button>
          )
        }
      />

      {loading || !user ? (
        <p>{t('common.loading')}</p>
      ) : !canView(user.access) ? (
        <Callout tone="crit" title={t('page.noAccessTitle')}>
          {t('page.noAccessText')}
        </Callout>
      ) : (
        <>
          {isReadOnly(user.access) && <Callout tone="info">{t('page.readOnly')}</Callout>}

          <Tabs label={t('page.tabsLabel')} tabs={tabs} value={active} onChange={selectTab} idPrefix={TAB_PREFIX} />

          <TabPanel idPrefix={TAB_PREFIX} id={active}>
            {active === 'equipment' && <EquipmentUsageTab ref={tabRef} user={user} />}
            {active === 'labour' && <LabourRecordsTab ref={tabRef} user={user} />}
            {active === 'incidents' && <SafetyIncidentsTab ref={tabRef} user={user} />}
          </TabPanel>
        </>
      )}
    </Stack>
  );
}
