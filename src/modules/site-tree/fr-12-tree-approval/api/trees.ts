import type {
  ApprovalCheck,
  Tree,
  TreeFilters,
  TreeRecord,
} from '../types/tree';

// TEMPORARY mock data. Replace with real backend calls later.
const PROTECTED_SPECIES = ['Ebony', 'Satinwood', 'Calamander'];

const PERMITS: Record<string, { validUntil: string; quotaM3: number }> = {
  'PER-010': { validUntil: '2027-03-31', quotaM3: 30 },
  'PER-011': { validUntil: '2027-03-31', quotaM3: 45 },
  'PER-012': { validUntil: '2027-06-30', quotaM3: 20 },
  'PER-013': { validUntil: '2027-03-31', quotaM3: 10 },
};

const records: TreeRecord[] = [
  { id: 1, treeCode: 'TREE-025', species: 'Teak', lot: 'Lot A-3', site: 'Site 02', gps: '6.9271 N, 79.8612 E', girthCm: 145, heightM: 18, volumeM3: 2.1, status: 'PENDING', surveyedBy: 'K. Perera', permitId: 'PER-010', surveyComplete: true, hasPhotoAndGps: true },
  { id: 2, treeCode: 'TREE-026', species: 'Mahogany', lot: 'Lot A-3', site: 'Site 02', gps: '6.9271 N, 79.8612 E', girthCm: 132, heightM: 18, volumeM3: 1.85, status: 'PENDING', surveyedBy: 'N. Fernando', permitId: 'PER-011', surveyComplete: true, hasPhotoAndGps: true },
  { id: 3, treeCode: 'TREE-027', species: 'Ebony', lot: 'Lot B-1', site: 'Site 03', gps: '6.9102 N, 79.8499 E', girthCm: 160, heightM: 20, volumeM3: 2.4, status: 'PENDING', surveyedBy: 'K. Perera', permitId: 'PER-013', surveyComplete: true, hasPhotoAndGps: true },
  { id: 4, treeCode: 'TREE-028', species: 'Jak', lot: 'Lot B-2', site: 'Site 03', gps: '6.9120 N, 79.8510 E', girthCm: 120, heightM: 15, volumeM3: 1.2, status: 'APPROVED', surveyedBy: 'S. Silva', permitId: 'PER-012', surveyComplete: true, hasPhotoAndGps: true },
  { id: 5, treeCode: 'TREE-029', species: 'Mahogany', lot: 'Lot C-1', site: 'Site 04', gps: '6.9300 N, 79.8700 E', girthCm: 110, heightM: 14, volumeM3: 1.05, status: 'REJECTED', surveyedBy: 'N. Fernando', permitId: 'PER-011', surveyComplete: true, hasPhotoAndGps: false, rejectReason: 'Photo missing' },
];

function today(): string {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-');
}

function toTree(record: TreeRecord): Tree {
  const permit = PERMITS[record.permitId];
  const used = records
    .filter((r) => r.permitId === record.permitId && r.status === 'APPROVED')
    .reduce((sum, r) => sum + r.volumeM3, 0);

  return {
    ...record,
    isProtected: PROTECTED_SPECIES.includes(record.species),
    permitValidUntil: permit?.validUntil ?? '',
    quotaLeftM3: Math.round(((permit?.quotaM3 ?? 0) - used) * 100) / 100,
  };
}

/** The checks shown in the review panel. BR-01 (permit, quota) and BR-02 (protected). */
export function getApprovalChecks(tree: Tree): ApprovalCheck[] {
  return [
    { key: 'notProtected', passed: !tree.isProtected, values: { species: tree.species } },
    {
      key: 'validPermit',
      passed: tree.permitValidUntil !== '' && tree.permitValidUntil >= today(),
      values: { permit: tree.permitId, date: tree.permitValidUntil },
    },
    {
      key: 'quotaEnough',
      passed: tree.quotaLeftM3 >= tree.volumeM3,
      values: { left: tree.quotaLeftM3, needs: tree.volumeM3 },
    },
    { key: 'surveyComplete', passed: tree.surveyComplete },
    { key: 'photoGps', passed: tree.hasPhotoAndGps },
  ];
}

export async function getTrees(filters: Partial<TreeFilters> = {}): Promise<Tree[]> {
  const code = (filters.treeCode ?? '').trim().toLowerCase();

  return records
    .map(toTree)
    .filter((t) => !filters.lot || t.lot === filters.lot)
    .filter((t) => !filters.species || t.species === filters.species)
    .filter((t) => {
      if (!filters.status) return true;
      if (filters.status === 'PROTECTED') return t.isProtected;
      return t.status === filters.status;
    })
    .filter((t) => !code || t.treeCode.toLowerCase().includes(code));
}

function findRecord(id: number): TreeRecord {
  const record = records.find((r) => r.id === id);
  if (!record) {
    throw new Error('treeApprovalPage.error.notFound');
  }
  return record;
}

export async function approveTree(id: number): Promise<Tree> {
  const record = findRecord(id);
  if (record.status !== 'PENDING') {
    throw new Error('treeApprovalPage.error.notPending');
  }

  const tree = toTree(record);
  if (tree.isProtected) {
    throw new Error('treeApprovalPage.error.protected'); // BR-02
  }
  const permitOk = tree.permitValidUntil !== '' && tree.permitValidUntil >= today();
  if (!permitOk) {
    throw new Error('treeApprovalPage.error.permit'); // BR-06
  }
  if (tree.quotaLeftM3 < tree.volumeM3) {
    throw new Error('treeApprovalPage.error.quota'); // BR-01
  }

  record.status = 'APPROVED';
  return toTree(record);
}

export async function rejectTree(id: number, reason: string): Promise<Tree> {
  const record = findRecord(id);
  if (record.status !== 'PENDING') {
    throw new Error('treeApprovalPage.error.notPending');
  }
  if (!reason.trim()) {
    throw new Error('treeApprovalPage.error.reasonRequired');
  }

  record.status = 'REJECTED';
  record.rejectReason = reason.trim();
  return toTree(record);
}