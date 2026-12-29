'use client';

/** The status badge and the edit / deactivate menu at the end of a master data row. */
import { Badge } from '@/shared/components/ui/Badge';
import { tableStyles } from '@/shared/components/ui/DataTable';
import { RowMenu } from '@/shared/components/ui/RowMenu';
import { useT } from '@/web-requirements/wr-08-multi-language';

export function EntryCells({
  name,
  active,
  canUpdate,
  onEdit,
  onStatus,
}: {
  name: string;
  active: boolean;
  canUpdate: boolean;
  onEdit: () => void;
  /** Leave out for entries that must stay active. */
  onStatus?: () => void;
}) {
  const t = useT();
  return (
    <>
      <td>
        <Badge tone={active ? 'ok' : 'neutral'}>
          {t(active ? 'masterData.species.active' : 'masterData.species.inactive')}
        </Badge>
      </td>
      <td className={tableStyles.actions}>
        {canUpdate && (
          <RowMenu
            label={t('common.moreActions', { name })}
            items={[
              { label: t('common.edit'), icon: 'edit' as const, onSelect: onEdit },
              ...(onStatus
                ? [
                    {
                      label: t(active ? 'masterData.grades.deactivate' : 'masterData.grades.reactivate'),
                      icon: active ? ('close' as const) : ('check' as const),
                      onSelect: onStatus,
                    },
                  ]
                : []),
            ]}
          />
        )}
      </td>
    </>
  );
}
