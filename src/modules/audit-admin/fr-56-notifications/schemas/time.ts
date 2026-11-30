/** "10 min ago" style text for a notification time. `t` is the WR-08 translator. */
type Translate = (key: string, params?: Record<string, string | number>) => string;

export function timeAgo(iso: string, t: Translate): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return t('notifications.time.justNow');
  if (minutes < 60) return t('notifications.time.minutes', { n: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t('notifications.time.hours', { n: hours });
  const days = Math.round(hours / 24);
  return days === 1 ? t('time.yesterday') : t('notifications.time.days', { n: days });
}
