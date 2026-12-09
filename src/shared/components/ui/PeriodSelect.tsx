'use client';

import { formatDate } from '@/shared/lib/format';
import { PERIODS, periodRange, type Period } from '@/shared/lib/period';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { SelectField } from './SelectField';

/**
 * The one period picker for reports ("This month / Last 3 months / This year / Last year"), with
 * the exact dates under it so nobody has to guess what "last 3 months" covers.
 *
 *   const [period, setPeriod] = useState<Period>('QUARTER');
 *   <PeriodSelect value={period} onChange={setPeriod} today={today} />
 */
export function PeriodSelect({
  value,
  onChange,
  today,
  periods = PERIODS,
  label,
}: {
  value: Period;
  onChange: (period: Period) => void;
  today: string;
  periods?: Period[];
  label?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const { from, to } = periodRange(value, today);
  return (
    <SelectField
      label={label ?? t('ui.period.label')}
      value={value}
      onChange={(e) => onChange(e.target.value as Period)}
      options={periods.map((p) => ({ value: p, label: t(`ui.period.${p}`) }))}
      hint={t('ui.period.range', { from: formatDate(from, locale), to: formatDate(to, locale) })}
    />
  );
}
