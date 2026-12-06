'use client';

import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { Button } from '@/shared/components/ui/Button';

import type { FellingWorkOrder } from '../types/work-orders.types';

interface WorkOrderDetailsDialogProps {
  item: FellingWorkOrder;
  onClose: () => void;
}

export function WorkOrderDetailsDialog({
  item,
  onClose,
}: WorkOrderDetailsDialogProps) {
  return (
    <Dialog
      open={true}
      title="Felling Work Order Details"
      eyebrow="Felling Management"
      description={`Work Order ID: ${item.workOrderId}`}
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      footer={
        <Button onClick={onClose}>
          Close
        </Button>
      }
    >
      <FormSection title="Work Order Information">
        <div>
          <p className="text-sm text-muted-foreground">Scheduled Date</p>
          <p>{item.scheduledDate}</p>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Site</p>
          <p>{item.site}</p>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Assigned Team</p>
          <p>{item.assignedTeam}</p>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Equipment</p>
          <p>{item.equipment.join(', ')}</p>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Supervisor</p>
          <p>{item.supervisor}</p>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Status</p>
          <p>{item.status}</p>
        </div>
      </FormSection>
    </Dialog>
  );
}