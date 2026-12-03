/** FR-09 status and category helpers: badge colour (ok = green, warn = amber, crit = red) and i18n keys. */
import type { BadgeTone } from '@/shared/components/ui/Badge';

import type { DocCategory, DocStatus, UploadCategory } from '../types/permit-document.types';

export const STATUS_TONE: Record<DocStatus, BadgeTone> = {
  PENDING_REVIEW: 'warn',
  VERIFIED: 'ok',
  REJECTED: 'crit',
  REGULATOR_READY: 'ok',
};

export const STATUSES: DocStatus[] = ['VERIFIED', 'PENDING_REVIEW', 'REJECTED', 'REGULATOR_READY'];
export const UPLOAD_CATEGORIES: UploadCategory[] = ['COMPANY_LICENCE', 'FELLING_PERMIT', 'TRANSPORT_PERMIT'];

export const statusKey = (status: DocStatus) => `permitDocs.status.${status}`;
export const categoryKey = (category: DocCategory) => `permitDocs.category.${category}`;
