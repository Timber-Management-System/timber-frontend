'use client';

/** FR-15 · Felling teams: add a team, or take one off the drop-downs. Teams are never deleted (BR-09). */
import { useEffect, useState, type FormEvent } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { ApiError } from '@/shared/lib/api-client';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { createTeam, listAllTeams, listCoordinators, setTeamActive, type ManagedTeam } from '../api/work-orders.api';

import styles from './WorkOrders.module.css';

const FORM_ID = 'team-form';
const EMPTY = { code: '', name: '', leader: '', members: '4' };

export function TeamsDialog({ onClose, onChanged }: { onClose: () => void; onChanged: () => void }) {
  const t = useT();
  const [teams, setTeams] = useState<ManagedTeam[]>([]);
  const [leaders, setLeaders] = useState<string[]>([]);
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([listAllTeams(), listCoordinators()])
      .then(([list, people]) => {
        if (!active) return;
        setTeams(list);
        setLeaders(people);
      })
      .catch(() => {
        if (active) setError(t('common.saveError'));
      });
    return () => {
      active = false;
    };
  }, [version, t]);

  async function run(change: () => Promise<unknown>) {
    setError('');
    setSaving(true);
    try {
      await change();
      setVersion((v) => v + 1);
      onChanged();
      return true;
    } catch (e) {
      setError((e instanceof ApiError && e.serverMessage) || t('common.saveError'));
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    const ok = await run(() =>
      createTeam({
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        leader: values.leader,
        members: Number(values.members),
      }),
    );
    if (ok) setValues(EMPTY);
  }

  const complete = values.code.trim() && values.name.trim() && values.leader && Number(values.members) >= 1;

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('workOrders.teams.title')}
      closeLabel={t('common.close')}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving} disabled={!complete}>
          {t('workOrders.teams.add')}
        </Button>
      }
    >
      {error && <Callout tone="crit">{error}</Callout>}
      <ul className={styles.teamList}>
        {teams.map((team) => (
          <li key={team.id}>
            <span>
              <strong>{team.id}</strong> · {team.name} · {team.leader} · {team.members}
            </span>
            {!team.active && <Badge tone="neutral">{t('workOrders.teams.inactive')}</Badge>}
            <Button
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={() => void run(() => setTeamActive(team, !team.active))}
            >
              {t(team.active ? 'workOrders.teams.deactivate' : 'workOrders.teams.activate')}
            </Button>
          </li>
        ))}
      </ul>
      <form id={FORM_ID} onSubmit={add} className={styles.teamForm}>
        <TextField
          label={t('workOrders.teams.code')}
          placeholder="TEAM-A"
          value={values.code}
          onChange={(e) => setValues({ ...values, code: e.target.value })}
          required
        />
        <TextField
          label={t('workOrders.teams.name')}
          value={values.name}
          onChange={(e) => setValues({ ...values, name: e.target.value })}
          required
        />
        <SelectField
          label={t('workOrders.col.leader')}
          value={values.leader}
          onChange={(e) => setValues({ ...values, leader: e.target.value })}
          placeholder={t('common.select')}
          options={leaders.map((name) => ({ value: name, label: name }))}
          required
        />
        <TextField
          label={t('workOrders.teams.members')}
          type="number"
          min="1"
          max="50"
          value={values.members}
          onChange={(e) => setValues({ ...values, members: e.target.value })}
          required
        />
      </form>
    </Dialog>
  );
}
