'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import jsQR from 'jsqr';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { useT, useTranslateOr } from '@/web-requirements/wr-08-multi-language';
import styles from './receiving.module.css';

interface Props {
  onScan: (code: string) => void;
  onClose: () => void;
}

type CameraState = 'idle' | 'starting' | 'scanning';
type ScanError = 'insecure' | 'permission' | 'noCamera' | 'camera' | 'image' | 'noCode';

const CAMERA_INTERVAL_MS = 180;
const MAX_IMAGE_SIDE = 1600;

function stopTracks(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

/** Decode locally. The WR-07 tag contains only the printed Log ID. */
function decodeFrame(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  width: number,
  height: number,
  maxSide: number,
): string | undefined {
  if (!width || !height) return undefined;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas unavailable');
  context.drawImage(source, 0, 0, w, h);
  const pixels = context.getImageData(0, 0, w, h);
  return jsQR(pixels.data, w, h)?.data.trim() || undefined;
}

function cameraError(cause: unknown): ScanError {
  if (cause instanceof DOMException) {
    if (cause.name === 'NotAllowedError' || cause.name === 'SecurityError') return 'permission';
    if (cause.name === 'NotFoundError' || cause.name === 'DevicesNotFoundError') return 'noCamera';
  }
  return 'camera';
}

export default function ReceivingQrScanner({ onScan, onClose }: Props) {
  const t = useT();
  const tOr = useTranslateOr();
  const tr = (key: string, fallback: string) => tOr(`logReceiving.${key}`, fallback);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generation = useRef(0);
  const mounted = useRef(false);
  const delivered = useRef(false);
  const [camera, setCamera] = useState<CameraState>('idle');
  const [readingImage, setReadingImage] = useState(false);
  const [error, setError] = useState<ScanError | null>(null);

  // Invalidate pending camera requests and release the camera on close or unmount.
  const stopCamera = useCallback(() => {
    generation.current += 1;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    stopTracks(streamRef.current);
    streamRef.current = null;
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopCamera();
    };
  }, [stopCamera]);

  function accept(code: string) {
    if (!mounted.current || delivered.current) return;
    delivered.current = true;
    stopCamera();
    onScan(code);
  }

  async function startCamera() {
    if (delivered.current) return;
    setError(null);
    stopCamera();
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('insecure');
      setCamera('idle');
      return;
    }

    const currentGeneration = generation.current;
    const active = () => mounted.current && !delivered.current && generation.current === currentGeneration;
    setCamera('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (!active()) {
        stopTracks(stream);
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error('Video unavailable');
      video.srcObject = stream;
      await video.play();
      if (!active()) return;
      setCamera('scanning');

      const canvas = document.createElement('canvas');
      const tick = () => {
        if (!active()) return;
        try {
          if (video.readyState >= 2) {
            const code = decodeFrame(canvas, video, video.videoWidth, video.videoHeight, 960);
            if (code) {
              accept(code);
              return;
            }
          }
          timerRef.current = setTimeout(tick, CAMERA_INTERVAL_MS);
        } catch {
          if (active()) {
            stopCamera();
            setCamera('idle');
            setError('camera');
          }
        }
      };
      tick();
    } catch (cause) {
      if (!active()) return;
      stopCamera();
      setCamera('idle');
      setError(cameraError(cause));
    }
  }

  function close() {
    stopCamera();
    onClose();
  }

  async function readImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Allow selecting the same file again.
    event.target.value = '';
    if (!file || delivered.current || readingImage) return;
    stopCamera();
    setCamera('idle');
    setError(null);
    setReadingImage(true);

    let bitmap: ImageBitmap | undefined;
    try {
      bitmap = await createImageBitmap(file);
      if (!mounted.current || delivered.current) return;
      const code = decodeFrame(document.createElement('canvas'), bitmap, bitmap.width, bitmap.height, MAX_IMAGE_SIDE);
      if (code) accept(code);
      else setError('noCode');
    } catch {
      if (mounted.current && !delivered.current) setError('image');
    } finally {
      bitmap?.close();
      if (mounted.current && !delivered.current) setReadingImage(false);
    }
  }

  const errors: Record<ScanError, string> = {
    insecure: tr('qrSecureContext', 'Camera access requires HTTPS or localhost. Choose a QR image or enter the Log ID manually.'),
    permission: tr('qrPermission', 'Camera permission was denied. Allow camera access in your browser and try again.'),
    noCamera: tr('qrNoCamera', 'No camera was found. You can choose a QR image instead.'),
    camera: tr('qrCameraError', 'Could not use the camera. Check that it is connected and not in use by another app.'),
    image: tr('qrImageError', 'The image could not be read. Choose a supported image such as PNG or JPEG.'),
    noCode: tr('qrNoCode', 'No QR code was found. Try a clear, uncropped image of the tag.'),
  };

  return (
    <Dialog
      open
      size="md"
      title={tr('scanQr', 'Scan QR Code')}
      description={tr('qrScanDescription', 'Scan the QR tag on the log to retrieve its ID.')}
      onClose={close}
      footer={<Button variant="secondary" onClick={close}>{t('common.cancel')}</Button>}
    >
      <div className={styles.qrScanner}>
        {/* Keep the video mounted while the camera starts. */}
        <video
          ref={videoRef}
          className={styles.qrVideo}
          autoPlay
          muted
          playsInline
          hidden={camera === 'idle'}
          aria-label={tr('qrCameraPreview', 'QR camera preview')}
        />
        {camera === 'starting' && <Callout>{tr('qrStarting', 'Waiting for camera access…')}</Callout>}
        {camera === 'scanning' && <p role="status" className={styles.lookupHint}>
          {tr('qrAim', 'Hold the QR tag steady inside the camera view.')}
        </p>}
        {error && <Callout tone="warn">{errors[error]}</Callout>}
        <div className={styles.qrActions}>
          {camera === 'idle' ? (
            <Button disabled={readingImage} onClick={() => void startCamera()}>
              {tr('qrStartCamera', 'Start camera')}
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => { stopCamera(); setCamera('idle'); setError(null); }}>
              {tr('qrStopCamera', 'Stop camera')}
            </Button>
          )}
          <Button
            variant="secondary"
            loading={readingImage}
            onClick={() => {
              // Do not let a camera result compete with the selected image.
              stopCamera();
              setCamera('idle');
              setError(null);
              fileRef.current?.click();
            }}
          >
            {tr('qrChooseImage', 'Choose QR image')}
          </Button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(event) => void readImage(event)} />
        </div>
        <p className={styles.lookupHint}>{tr('qrLocalHint', 'Camera frames and images are decoded on this device. You will review the matched log before adding it.')}</p>
      </div>
    </Dialog>
  );
}
