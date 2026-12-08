import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-03: every log keeps its unique ID linked to its tree and permit (FR-17, FR-24, FR-33, FR-54).
 *
 * A log, and anything made from it, must always lead back to one tree and one felling permit.
 * Frontend check only: it explains which link is missing before the user saves or reports.
 */
export interface TraceLinks {
  logId: string;
  treeId?: string | null;
  permitId?: string | null;
}

/** Log IDs look like "LOG-001" or "LOG-2026-00042". */
const LOG_ID = /^LOG-(\d{4}-)?\d{3,6}$/;

export function isValidLogId(logId: string): boolean {
  return LOG_ID.test(logId.trim().toUpperCase());
}

export function checkLogTraceable({ logId, treeId, permitId }: TraceLinks): RuleResult {
  if (!logId?.trim() || !isValidLogId(logId)) {
    return fail('BR-03', 'INVALID_LOG_ID', 'rules.br03.invalidLogId', { logId: logId ?? '' });
  }
  if (!treeId?.trim()) return fail('BR-03', 'TREE_LINK_MISSING', 'rules.br03.treeMissing', { logId });
  if (!permitId?.trim()) return fail('BR-03', 'PERMIT_LINK_MISSING', 'rules.br03.permitMissing', { logId });
  return pass();
}

/** True when each log ID appears only once (a QR tag can't be printed twice for two logs). */
export function checkUniqueLogIds(logIds: readonly string[]): RuleResult {
  const seen = new Set<string>();
  for (const id of logIds) {
    const key = id.trim().toUpperCase();
    if (seen.has(key)) return fail('BR-03', 'DUPLICATE_LOG_ID', 'rules.br03.duplicateLogId', { logId: id });
    seen.add(key);
  }
  return pass();
}
