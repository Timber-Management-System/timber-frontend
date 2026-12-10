import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pageButtons, pageRange } from '../ui/pagination-math.ts';
import { trailFor } from '../layout/breadcrumb-trail.ts';

test('page range and page buttons', () => {
  assert.deepEqual(pageRange(2, 10, 57), { from: 11, to: 20 });
  assert.deepEqual(pageRange(6, 10, 57), { from: 51, to: 57 });
  assert.deepEqual(pageRange(1, 10, 0), { from: 0, to: 0 });
  assert.deepEqual(pageButtons(1, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(pageButtons(5, 12), [1, 'gap', 4, 5, 6, 'gap', 12]);
  assert.deepEqual(pageButtons(1, 12), [1, 2, 'gap', 12]);
});

const groups = [
  { id: 'main', items: [{ id: 'dashboard', label: 'Dashboard', icon: 'grid' as const, href: '/dashboard' }] },
  {
    id: 'ops',
    items: [
      {
        id: 'licence',
        label: 'Licence & Permit',
        icon: 'file' as const,
        children: [
          { id: 'licence.company', label: 'Company licences', href: '/licence-permit/company-licence' },
          { id: 'licence.quota', label: 'Quota tracking', href: '/licence-permit/quota-tracking' },
        ],
      },
      {
        id: 'reports',
        label: 'Reports',
        icon: 'chart' as const,
        children: [{ id: 'reports.wages', label: 'Wages', href: '/reports/wages' }],
      },
    ],
  },
];
const t = (_key: string, fallback: string) => fallback;

test('breadcrumb trail comes from the menu', () => {
  assert.deepEqual(trailFor('/dashboard', groups, t, '/dashboard'), []);
  assert.deepEqual(trailFor('/licence-permit/quota-tracking', groups, t, '/dashboard'), [
    { label: 'Home', href: '/dashboard' },
    { label: 'Licence & Permit', href: '/licence-permit/company-licence' },
    { label: 'Quota tracking', href: '/licence-permit/quota-tracking' },
  ]);
  // On the section's first page the section name is not a link to the same page.
  assert.deepEqual(trailFor('/licence-permit/company-licence', groups, t, '/dashboard')[1], { label: 'Licence & Permit' });
  assert.deepEqual(trailFor('/reports', groups, t, '/dashboard'), [{ label: 'Home', href: '/dashboard' }, { label: 'Reports' }]);
});
