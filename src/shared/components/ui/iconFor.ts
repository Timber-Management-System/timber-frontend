import type { IconName } from './Icon';

/**
 * Picks an icon from what a summary number is about ("Expiring permits" → file, "Overdue" → wallet),
 * so every stat card and dashboard tile shows a related icon without each page choosing one.
 * Matches the tile id and its English label; pass `icon` on the tile to choose one yourself.
 */
const RULES: [RegExp, IconName][] = [
  [/user|login|account|crew|worker|labour|staff/i, 'users'],
  [/sync|device|offline/i, 'smartphone'],
  [/backup|uptime|health|safety|incident|override|hold/i, 'shield'],
  [/blocked|protected|unaccounted|risk|denied|rejected/i, 'blocked'],
  [/expir|due|overdue|days|deadline|age|ageing|aging|week|hour|time/i, 'clock'],
  [/permit|quota|licen|document|certificate|compliance/i, 'file'],
  [/tree|survey|felled|approval|species|replant|site|lot/i, 'tree'],
  [/felling|work.?order|team/i, 'axe'],
  [/trip|transit|vehicle|driver|discrepanc|deliver|dispatch|transport|route/i, 'truck'],
  [/yield|output|input|processing|downtime|machine|session|sawmill|production|grade|grading|inspect/i, 'factory'],
  [/limit|credit|revenue|sales|receivable|payable|cash|margin|cost|value|wage|pay|invoice|price|profit|lkr|amount/i, 'wallet'],
  [/quotation|order|purchase|complaint|credit|return|customer|supplier/i, 'cart'],
  [/log|stock|inventory|volume|m3|m³|location|yard|item/i, 'box'],
  [/active|approved|done|complete|ok|valid|reconciled|counted/i, 'check'],
  [/alert|warning|attention|urgent|critical|issue|problem/i, 'warning'],
  [/total|all|count/i, 'chart'],
];

export function iconFor(...texts: (string | undefined)[]): IconName {
  const text = texts.filter(Boolean).join(' ');
  return RULES.find(([re]) => re.test(text))?.[1] ?? 'chart';
}
