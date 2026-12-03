'use client';

/**
 * FR-18 · Equipment, labour & safety (wireframes S-04.6, S-04.9, S-04.10, S-04.12).
 * One page with three tabs; the active tab is kept in the URL (?tab=equipment|labour|incidents).
 */
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { Icon } from '@/shared/components/ui/Icon';

import { useFr18Role } from '../hooks/useFr18Role';
import { t } from '../i18n/t';
import { canView, isReadOnly } from '../permissions/fr18-permissions';

import { RoleSwitcher } from './common/RoleSwitcher';
import { Tabs, type TabItem } from './common/Tabs';
import styles from './EquipmentSafetyPage.module.css';
import { EquipmentUsageTab } from './equipment/EquipmentUsageTab';
import { SafetyIncidentsTab } from './incidents/SafetyIncidentsTab';
import { LabourRecordsTab } from './labour/LabourRecordsTab';

type TabId = 'equipment' | 'labour' | 'incidents';
const TAB_IDS: TabId[] = ['equipment', 'labour', 'incidents'];
const TAB_PREFIX = 'fr18';

export function EquipmentSafetyPage() {
  // useSearchParams needs a Suspense boundary so the route can still be pre-rendered.
  return (
    <Suspense fallback={<p className={styles.fallback}>{t('common.loading')}</p>}>
      <EquipmentSafetyContent />
    </Suspense>
  );
}

function EquipmentSafetyContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, isMock, setRole } = useFr18Role();

  const requested = searchParams.get('tab');
  const active: TabId = TAB_IDS.includes(requested as TabId) ? (requested as TabId) : 'equipment';
  const tabs: TabItem<TabId>[] = TAB_IDS.map((id) => ({ id, label: t(`page.tabs.${id}`) }));

  function selectTab(id: TabId) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', id);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <section className={styles.page} aria-labelledby="fr18-title">
      <header className={styles.head}>
        <div className={styles.heading}>
          <p className={styles.kicker}>{t('page.kicker')}</p>
          <h1 id="fr18-title" className={styles.title}>
            {t('page.title')}
          </h1>
          <p className={styles.subtitle}>{t('page.subtitle')}</p>
        </div>
        {isMock && (
          <div className={styles.role}>
            <RoleSwitcher role={user.role} onChange={setRole} />
          </div>
        )}
      </header>

      {!canView(user.role) ? (
        <div className={styles.noAccess} role="alert">
          <Icon name="blocked" size={22} />
          <div>
            <p className={styles.noAccessTitle}>{t('page.noAccessTitle')}</p>
            <p>{t('page.noAccessText', { role: t(`roles.${user.role}`) })}</p>
          </div>
        </div>
      ) : (
        <>
          {isReadOnly(user.role) && (
            <p className={styles.readOnly}>
              <Icon name="info" size={16} />
              {t('page.readOnly')}
            </p>
          )}

          <Tabs label={t('page.tabsLabel')} items={tabs} active={active} onChange={selectTab} idPrefix={TAB_PREFIX} />

          <div
            role="tabpanel"
            id={`${TAB_PREFIX}-panel-${active}`}
            aria-labelledby={`${TAB_PREFIX}-tab-${active}`}
            className={styles.panel}
          >
            {active === 'equipment' && <EquipmentUsageTab user={user} />}
            {active === 'labour' && <LabourRecordsTab user={user} />}
            {active === 'incidents' && <SafetyIncidentsTab user={user} />}
          </div>
        </>
      )}
    </section>
  );
}
