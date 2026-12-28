/** Reads a species import file (CSV, as Excel saves it) and matches its columns (S-22.7). */
import type { ImportRow } from '../types/changes.types';

export const IMPORT_FIELDS = ['code', 'nameEn', 'scientificName', 'protectedText', 'tradeGroup', 'density'] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
/** The column of each field; -1 when the file does not have it. */
export type ColumnMatch = Record<ImportField, number>;

export const TEMPLATE_HEADERS: Record<ImportField, string> = {
  code: 'Code',
  nameEn: 'Common name',
  scientificName: 'Scientific name',
  protectedText: 'Protected',
  tradeGroup: 'Trade group',
  density: 'Density kg/m3',
};

const SAME_AS: Record<ImportField, string[]> = {
  code: ['code', 'speciescode'],
  nameEn: ['commonname', 'name', 'species'],
  scientificName: ['scientificname', 'botanicalname'],
  protectedText: ['protected', 'isprotected'],
  tradeGroup: ['tradegroup', 'group'],
  density: ['densitykg/m3', 'densitykg/m³', 'density'],
};

/** RFC 4180 style: quoted cells may hold commas, quotes ("") and line breaks. Also reads ; separated files. */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^\uFEFF/, '');
  const firstLine = body.split(/\r?\n/, 1)[0];
  const separator = firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (body[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === separator) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && body[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const key = (header: string) => header.toLowerCase().replace(/[\s_-]/g, '');

export function matchColumns(headers: string[]): ColumnMatch {
  const keys = headers.map(key);
  return Object.fromEntries(
    IMPORT_FIELDS.map((f) => [f, keys.findIndex((k) => SAME_AS[f].includes(k))]),
  ) as ColumnMatch;
}

/** The data rows as import rows; row is the line in the file (the header is line 1). Empty lines are left out. */
export function toImportRows(table: string[][], match: ColumnMatch): ImportRow[] {
  return table
    .slice(1)
    .map((cells, i) => ({ cells, row: i + 2 }))
    .filter(({ cells }) => cells.some((c) => c.trim() !== ''))
    .map(({ cells, row }) => ({
      row,
      ...(Object.fromEntries(IMPORT_FIELDS.map((f) => [f, (cells[match[f]] ?? '').trim()])) as Omit<ImportRow, 'row'>),
    }));
}
