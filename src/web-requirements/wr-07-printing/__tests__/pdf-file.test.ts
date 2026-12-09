import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildPdf } from '../pdf/pdf-file.ts';

const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);

test('builds a PDF with one page per image and a correct cross-reference table', () => {
  const bytes = buildPdf(
    [
      { jpeg: fakeJpeg, width: 10, height: 14 },
      { jpeg: fakeJpeg, width: 10, height: 14 },
    ],
    { title: 'Delivery note DN-2026-088', created: new Date('2026-12-09T00:00:00Z') },
  );
  const text = new TextDecoder('latin1').decode(bytes);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.match(text, /\/Count 2/);
  assert.match(text, /\/Title \(Delivery note DN-2026-088\)/);

  // Every xref offset must point at "<id> 0 obj".
  const start = Number(text.match(/startxref\n(\d+)/)?.[1]);
  assert.ok(text.slice(start).startsWith('xref'));
  const entries = text
    .slice(start)
    .split('\n')
    .slice(3)
    .filter((l) => / 00000 n $/.test(l));
  assert.equal(entries.length, 9);
  entries.forEach((entry, i) => {
    const offset = Number(entry.slice(0, 10));
    assert.ok(text.slice(offset).startsWith(`${i + 1} 0 obj`), `object ${i + 1}`);
  });
});

test('non-English titles are stored as UTF-16 so Sinhala and Tamil names survive', () => {
  const text = new TextDecoder('latin1').decode(
    buildPdf([{ jpeg: fakeJpeg, width: 1, height: 1 }], { title: 'බෙදාහැරීම' }),
  );
  assert.match(text, /\/Title <FEFF0DB6/);
});

test('refuses an empty document', () => {
  assert.throws(() => buildPdf([]));
});
