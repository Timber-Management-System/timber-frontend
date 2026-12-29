'use client';

import { LinkTabs } from '@/shared/components/ui/LinkTabs';
import { useT } from '@/web-requirements/wr-08-multi-language';

const BASE = '/audit-admin/master-data';

/** The master data lists shown as tabs (S-12.3). Products and reason codes open from the hub. */
export function MasterDataTabs() {
  const t = useT();
  return (
    <LinkTabs
      label={t('masterData.title')}
      tabs={[
        { href: `${BASE}/species`, label: t('masterData.cards.species.title') },
        { href: `${BASE}/grades`, label: t('masterData.grades.title') },
        { href: `${BASE}/units`, label: t('masterData.cards.units.title') },
        { href: `${BASE}/locations`, label: t('masterData.cards.locations.title') },
        { href: `${BASE}/tax-rates`, label: t('masterData.cards.tax.title') },
        { href: `${BASE}/volume-settings`, label: t('masterData.cards.volume.title') },
      ]}
    />
  );
}
