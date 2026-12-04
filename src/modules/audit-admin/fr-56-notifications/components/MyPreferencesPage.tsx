'use client';

/**
 * FR-56 · S-21.7 My notification preferences: for each kind of event, choose in-app, email or SMS,
 * and set quiet hours. Everyone can open this page; it only changes their own choices.
 * Email addresses and phone numbers are not edited here: they come from the user profile (FR-01).
 */
import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { PreferencesError, saveMyPreferences } from '../api/notifications.api';
import { useMyPreferences } from '../hooks/useMyPreferences';
import { alwaysInApp, defaultPreferences, eventsForRole } from '../schemas/notification.schema';
import type { NotificationChannel, NotificationPreferences } from '../types/notification.types';

import styles from './MyPreferencesPage.module.css';
import { NotificationsNav } from './NotificationsNav';

const CHANNELS: NotificationChannel[] = ['inApp', 'email', 'sms'];

/** Loads my saved choices, then shows the form (the form starts from them, so no state is copied in an effect). */
export function MyPreferencesPage() {
  const t = useT();
  const { prefs, error } = useMyPreferences();
  if (error || !prefs) {
    return (
      <div className={styles.page}>
        {error ? (
          <Callout tone="crit">{t('common.loadError')}</Callout>
        ) : (
          <p className={styles.muted}>{t('common.loading')}</p>
        )}
      </div>
    );
  }
  return <PreferencesForm initial={prefs} />;
}

function PreferencesForm({ initial }: { initial: NotificationPreferences }) {
  const t = useT();
  const role = useSession().user?.role;
  const [prefs, setPrefs] = useState<NotificationPreferences>(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'crit'; text: string } | null>(null);

  const setChannel = (eventId: string, channel: NotificationChannel, on: boolean) => {
    setMessage(null);
    setPrefs((p) => ({ ...p, events: { ...p.events, [eventId]: { ...p.events[eventId], [channel]: on } } }));
  };

  const setQuiet = (patch: Partial<NotificationPreferences['quietHours']>) => {
    setMessage(null);
    setPrefs((p) => ({ ...p, quietHours: { ...p.quietHours, ...patch } }));
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const saved = await saveMyPreferences(prefs);
      setPrefs(saved);
      setMessage({ tone: 'ok', text: t('notifications.prefs.saved') });
    } catch (err) {
      const code = err instanceof PreferencesError ? err.code : null;
      setMessage({ tone: 'crit', text: code ? t(`notifications.prefs.errors.${code}`) : t('common.saveError') });
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setMessage(null);
    setPrefs(defaultPreferences());
  };

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('admin.title') },
          { label: t('notifications.title') },
          { label: t('notifications.prefs.tab') },
        ]}
        title={t('notifications.prefs.title')}
        description={t('notifications.prefs.description')}
      />

      <NotificationsNav />

      {message && (
        <div className={styles.message}>
          <Callout tone={message.tone}>{message.text}</Callout>
        </div>
      )}

      {
        <>
          <section className={styles.card} aria-labelledby="pref-events">
            <h2 id="pref-events" className={styles.heading}>
              {t('notifications.prefs.events')}
            </h2>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t('notifications.prefs.event')}</th>
                  {CHANNELS.map((c) => (
                    <th key={c} scope="col" className={styles.channel}>
                      {t(`notifications.channels.${c}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {eventsForRole(role).map((e) => (
                  <tr key={e.id}>
                    <th scope="row" className={styles.eventCell}>
                      <span className={styles.eventName}>{t(`notifications.events.${e.id}`)}</span>
                      <span className={styles.eventMeta}>
                        {t(`notifications.modules.${e.module}`)} · {e.source}
                        {e.level === 'critical' && <Badge tone="crit">{t('notifications.level.critical')}</Badge>}
                      </span>
                    </th>
                    {CHANNELS.map((c) => {
                      const locked = c === 'inApp' && alwaysInApp(e.id);
                      return (
                        <td key={c} className={styles.channel} data-label={t(`notifications.channels.${c}`)}>
                          <Checkbox
                            label={
                              <span className="sr-only">{`${t(`notifications.events.${e.id}`)}: ${t(`notifications.channels.${c}`)}`}</span>
                            }
                            checked={locked ? true : Boolean(prefs.events[e.id]?.[c])}
                            disabled={locked}
                            onChange={(ev) => setChannel(e.id, c, ev.target.checked)}
                          />
                          <span className={styles.channelLabel} aria-hidden="true">
                            {t(`notifications.channels.${c}`)}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className={styles.hint}>{t('notifications.prefs.criticalNote')}</p>
          </section>

          <section className={styles.card} aria-labelledby="pref-quiet">
            <h2 id="pref-quiet" className={styles.heading}>
              {t('notifications.prefs.quietHours')}
            </h2>
            <p className={styles.hint}>{t('notifications.prefs.quietHoursHint')}</p>
            <Checkbox
              label={t('notifications.prefs.quietHoursOn')}
              checked={prefs.quietHours.enabled}
              onChange={(e) => setQuiet({ enabled: e.target.checked })}
            />
            <div className={styles.times}>
              <TextField
                label={t('notifications.prefs.from')}
                type="time"
                value={prefs.quietHours.from}
                disabled={!prefs.quietHours.enabled}
                onChange={(e) => setQuiet({ from: e.target.value })}
              />
              <TextField
                label={t('notifications.prefs.to')}
                type="time"
                value={prefs.quietHours.to}
                disabled={!prefs.quietHours.enabled}
                onChange={(e) => setQuiet({ to: e.target.value })}
              />
            </div>
          </section>

          <div className={styles.actions}>
            <Button variant="secondary" onClick={reset} disabled={saving}>
              {t('notifications.prefs.reset')}
            </Button>
            <Button onClick={save} loading={saving}>
              {t('common.saveChanges')}
            </Button>
          </div>
        </>
      }
    </div>
  );
}
