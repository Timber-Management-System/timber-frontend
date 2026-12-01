'use client';

import { LinkTabs } from '@/shared/components/ui/LinkTabs';
import { useT } from '@/web-requirements/wr-08-multi-language';

/** Tabs shared by the pages every user can open: my notifications and my preferences. */
export function NotificationsNav() {
  const t = useT();
  return (
    <LinkTabs
      label={t('notifications.sections')}
      tabs={[
        { href: '/audit-admin/notifications/inbox', label: t('notifications.centre.tab') },
        { href: '/audit-admin/notifications/preferences', label: t('notifications.prefs.tab') },
      ]}
    />
  );
}
