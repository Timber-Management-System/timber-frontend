'use client';

import Image from 'next/image';
import { useRef, useState, useSyncExternalStore, type ChangeEvent, type DragEvent } from 'react';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type { InspectionEvidence } from '../types';
import { formatFileSize } from '../utils/inspection-helpers';
import { EVIDENCE_ACCEPTED_TYPES, EVIDENCE_MAX_BYTES } from '../utils/inspection-options';
import { Glyph } from './InspectionIcons';

import styles from '../styles/quality-grading.module.css';

interface EvidenceUploaderProps {
  items: InspectionEvidence[];
  onChange: (items: InspectionEvidence[]) => void;
}

const ACCEPT = EVIDENCE_ACCEPTED_TYPES.join(',');
const MAX_MB = EVIDENCE_MAX_BYTES / (1024 * 1024);

// Offer the "Take photo" button only on touch devices that can open a camera.
function subscribeToPointer(onChange: () => void) {
  const query = window.matchMedia('(pointer: coarse)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
const cameraAvailable = () =>
  window.matchMedia('(pointer: coarse)').matches && typeof navigator.mediaDevices?.getUserMedia === 'function';

let evidenceCounter = 0;

function validateFile(file: File, t: ReturnType<typeof useT>): string | null {
  const isImage = (EVIDENCE_ACCEPTED_TYPES as readonly string[]).includes(file.type);
  if (!isImage) return t('qualityGrading.evidence.badType', { name: file.name });
  if (file.size > EVIDENCE_MAX_BYTES) {
    return t('qualityGrading.evidence.tooLarge', { name: file.name, size: formatFileSize(file.size), mb: MAX_MB });
  }
  return null;
}

/**
 * Section 06: photo upload. Files never leave the browser – previews use temporary object URLs that
 * are released when the wizard is discarded or the screen closes (see useQualityInspections).
 */
export function EvidenceUploader({ items, onChange }: EvidenceUploaderProps) {
  const t = useT();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const hasCamera = useSyncExternalStore(subscribeToPointer, cameraAvailable, () => false);

  function addFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const added: InspectionEvidence[] = [];
    const rejected: string[] = [];
    for (const file of Array.from(fileList)) {
      const problem = validateFile(file, t);
      if (problem) {
        rejected.push(problem);
        continue;
      }
      evidenceCounter += 1;
      added.push({
        id: `EV-${Date.now()}-${evidenceCounter}`,
        name: file.name,
        size: file.size,
        mimeType: file.type,
        previewUrl: URL.createObjectURL(file),
      });
    }
    setProblems(rejected);
    if (added.length > 0) onChange([...items, ...added]);
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    addFiles(event.target.files);
    event.target.value = ''; // allow choosing the same file again
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  }

  return (
    <div>
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={handleInput}
        aria-label={t('qualityGrading.evidence.chooseAria')}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={handleInput}
        aria-label={t('qualityGrading.evidence.cameraAria')}
      />

      <button
        type="button"
        className={`${styles.dropZone} ${dragging ? styles.dropZoneActive : ''}`}
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <Glyph name="camera" size={22} />
        <span className={styles.dropTitle}>{t('qualityGrading.evidence.upload')}</span>
        <span className={styles.dropHint}>
          {t('qualityGrading.evidence.hint', { mb: MAX_MB })}{hasCamera ? t('qualityGrading.evidence.cameraSupported') : ''}
        </span>
      </button>

      {hasCamera && (
        <button type="button" className={styles.cameraButton} onClick={() => cameraInputRef.current?.click()}>
          <Glyph name="camera" size={16} />
          {t('qualityGrading.evidence.takePhoto')}
        </button>
      )}

      {problems.length > 0 && (
        <ul className={styles.uploadProblems} role="alert">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <ul className={styles.evidenceList} aria-label={t('qualityGrading.evidence.listAria')}>
          {items.map((item) => (
            <li key={item.id} className={styles.evidenceItem}>
              <Image
                src={item.previewUrl}
                alt={t('qualityGrading.evidence.previewAlt', { name: item.name })}
                width={56}
                height={56}
                unoptimized
                className={styles.evidenceThumb}
              />
              <span className={styles.evidenceMeta}>
                <span className={styles.evidenceName}>{item.name}</span>
                <span className={styles.evidenceSize}>{formatFileSize(item.size)}</span>
              </span>
              <button
                type="button"
                className={styles.iconButton}
                onClick={() => onChange(items.filter((other) => other.id !== item.id))}
                aria-label={t('qualityGrading.evidence.removeAria', { name: item.name })}
              >
                <Glyph name="trash" size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
