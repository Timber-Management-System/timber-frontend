import type { BadgeTone } from '@/shared/components/ui/Badge';

import type { Tree } from '../types/tree';

/** Badge colour for a tree: protected trees show the red "crit" tone. */
export function treeTone(tree: Tree): BadgeTone {
  if (tree.isProtected) return 'crit';
  if (tree.status === 'APPROVED') return 'ok';
  if (tree.status === 'REJECTED') return 'crit';
  return 'warn';
}

/** i18n key for the status label shown in the table and the review panel. */
export function treeStatusKey(tree: Tree): string {
  if (tree.isProtected) return 'treeApprovalPage.status.protected';
  return `treeApprovalPage.status.${tree.status.toLowerCase()}`;
}