import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkLogTraceable, checkUniqueLogIds, isValidLogId } from '../index.ts';

test('recognises log ids', () => {
  assert.equal(isValidLogId('LOG-001'), true);
  assert.equal(isValidLogId('log-2026-00042'), true);
  assert.equal(isValidLogId('TREE-001'), false);
});

test('needs both the tree and the permit link', () => {
  const noTree = checkLogTraceable({ logId: 'LOG-001', permitId: 'FP-2026-001' });
  assert.equal(!noTree.ok && noTree.code, 'TREE_LINK_MISSING');
  const noPermit = checkLogTraceable({ logId: 'LOG-001', treeId: 'TREE-025' });
  assert.equal(!noPermit.ok && noPermit.code, 'PERMIT_LINK_MISSING');
  assert.equal(checkLogTraceable({ logId: 'LOG-001', treeId: 'TREE-025', permitId: 'FP-2026-001' }).ok, true);
});

test('refuses duplicate log ids', () => {
  const r = checkUniqueLogIds(['LOG-001', 'log-001']);
  assert.equal(!r.ok && r.code, 'DUPLICATE_LOG_ID');
  assert.equal(checkUniqueLogIds(['LOG-001', 'LOG-002']).ok, true);
});
