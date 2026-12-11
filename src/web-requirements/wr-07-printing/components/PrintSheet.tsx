'use client';

import type { ReactNode } from 'react';

import { Button, type ButtonProps } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import styles from './PrintSheet.module.css';

const PRINTING_CLASS = 'tt-printing';
const PATH_CLASS = 'tt-print-path';
const SHEET_ATTR = 'data-print-sheet';

/**
 * WR-07 printing. Wrap the printable document (invoice, credit note, statement, report) in
 * <PrintSheet>; <PrintButton> prints ONLY that sheet (no sidebar, top bar or buttons).
 * "Save as PDF" is the browser's own print option, so no PDF library is needed.
 *
 *   <PrintButton label={t('ui.printOrPdf')} />
 *   <PrintSheet title="Invoice INV-2026-0214">…document…</PrintSheet>
 *
 * Without the button (Ctrl+P) the browser prints the whole page as usual: the sheet only takes
 * over while our button is printing, so it can never hide other pages' content by accident.
 * Mark anything inside the sheet that must not print with className="no-print" (from noPrint).
 */
export function printSheet() {
  if (typeof window === 'undefined') return;
  const body = document.body;
  const root = document.documentElement;
  // Every element between <body> and a sheet, so the print CSS can stop it moving or clipping the sheet.
  const path = new Set<Element>();
  document.querySelectorAll(`[${SHEET_ATTR}]`).forEach((sheet) => {
    for (let el = sheet.parentElement; el && el !== body; el = el.parentElement) path.add(el);
  });
  const done = () => {
    body.classList.remove(PRINTING_CLASS);
    root.classList.remove(PRINTING_CLASS);
    path.forEach((el) => el.classList.remove(PATH_CLASS));
    window.removeEventListener('afterprint', done);
  };
  body.classList.add(PRINTING_CLASS);
  root.classList.add(PRINTING_CLASS);
  path.forEach((el) => el.classList.add(PATH_CLASS));
  window.addEventListener('afterprint', done);
  window.print();
  // Some browsers don't fire afterprint for a cancelled dialog: clean up on the next tick too.
  window.setTimeout(done, 1000);
}

export function PrintButton({ label, ...rest }: { label: string } & Omit<ButtonProps, 'onClick' | 'children'>) {
  return (
    <Button variant="secondary" leftIcon={<Icon name="download" />} onClick={printSheet} {...rest}>
      {label}
    </Button>
  );
}

export function PrintSheet({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <article className={styles.sheet} aria-label={title} data-print-sheet="">
      {children}
    </article>
  );
}

/** Class for parts of a sheet that must not print (buttons, hints). */
export const noPrint = styles.noPrint;
