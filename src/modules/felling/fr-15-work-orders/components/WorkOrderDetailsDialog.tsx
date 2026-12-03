'use client';

import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { Button } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { FellingWorkOrder } from '../types/work-orders.types';

interface WorkOrderDetailsDialogProps {
  item: FellingWorkOrder;
  onClose: () => void;
}

export function WorkOrderDetailsDialog({
  item,
  onClose,
}: WorkOrderDetailsDialogProps) {
  const t = useT();

  const description = t('fellingWorkOrders.details.description').replace(
    '{workOrderId}',
    item.workOrderId,
  );

  return (
    <Dialog
      open={true}
      title={t('fellingWorkOrders.details.title')}
      eyebrow={t('fellingWorkOrders.form.eyebrow')}
      description={description}
      closeLabel={t('common.close')}
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      footer={
        <Button onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      <FormSection title={t('fellingWorkOrders.details.sectionTitle')}>
        <div>
          <p className="text-sm text-muted-foreground">
            {t('fellingWorkOrders.fields.scheduledDate')}
          </p>
          <p>{item.scheduledDate}</p>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">
            {t('fellingWorkOrders.fields.site')}
          </p>
          <p>{item.site}</p>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">
            {t('fellingWorkOrders.fields.assignedTeam')}
          </p>
          <p>{item.assignedTeam}</p>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">
            {t('fellingWorkOrders.fields.equipment')}
          </p>
          <p>{item.equipment.join(', ')}</p>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">
            {t('fellingWorkOrders.fields.supervisor')}
          </p>
          <p>{item.supervisor}</p>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">
            {t('fellingWorkOrders.fields.status')}
          </p>
          <p>{item.status}</p>
        </div>
      </FormSection>
    </Dialog>
  );
}
