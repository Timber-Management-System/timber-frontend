'use client';

/**
 * WR-06 · Map view – an OpenStreetMap map with pins (no map library needed).
 * Tiles come from tile.openstreetmap.org (https://operations.osmfoundation.org/policies/tiles/ – light use only;
 * switch to a tile provider or a self-hosted server before heavy production traffic).
 * Drag to pan, the "+" / "−" buttons or the keyboard (arrows, + and −) to move and zoom.
 * The view fits the pins by itself. Pass `onMapClick` to let people pick a point.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './OsmMap.module.css';

export type MarkerTone = 'ok' | 'warn' | 'crit' | 'neutral' | 'brand';

export interface MapMarker {
  id: string;
  latitude: number;
  longitude: number;
  /** Short text shown next to the selected pin and used as the pin's accessible name. */
  label: string;
  tone?: MarkerTone;
}

export interface OsmMapProps {
  markers: MapMarker[];
  /** Accessible name of the whole map. */
  ariaLabel: string;
  selectedId?: string | null;
  onMarkerClick?: (id: string) => void;
  /** Called with the clicked point (not after a drag). */
  onMapClick?: (latitude: number, longitude: number) => void;
  /** Height in px. The map always fills the width of its box. */
  height?: number;
  /** Zoom used when there is only one pin (default 14). */
  singleZoom?: number;
}

const TILE = 256;
const MIN_ZOOM = 2;
const MAX_ZOOM = 18;
/** Sri Lanka, shown when there are no pins yet. */
const DEFAULT_VIEW = { latitude: 7.8731, longitude: 80.7718, zoom: 7 };

interface View {
  latitude: number;
  longitude: number;
  zoom: number;
}

function toPixel(lat: number, lng: number, zoom: number) {
  const scale = TILE * 2 ** zoom;
  const sin = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale };
}

function fromPixel(x: number, y: number, zoom: number) {
  const scale = TILE * 2 ** zoom;
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  return { latitude: (180 / Math.PI) * Math.atan(Math.sinh(n)), longitude: lng };
}

/** The view that shows every pin with some space around it. */
function fitView(markers: MapMarker[], width: number, height: number, singleZoom: number): View {
  if (markers.length === 0) return DEFAULT_VIEW;
  const lats = markers.map((m) => m.latitude);
  const lngs = markers.map((m) => m.longitude);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const west = Math.min(...lngs);
  const east = Math.max(...lngs);
  const centre = { latitude: (south + north) / 2, longitude: (west + east) / 2 };
  if (south === north && west === east) return { ...centre, zoom: singleZoom };
  for (let zoom = 16; zoom >= MIN_ZOOM; zoom--) {
    const a = toPixel(north, west, zoom);
    const b = toPixel(south, east, zoom);
    if (Math.abs(b.x - a.x) <= width - 90 && Math.abs(b.y - a.y) <= height - 90) return { ...centre, zoom };
  }
  return { ...centre, zoom: MIN_ZOOM };
}

export function OsmMap({
  markers,
  ariaLabel,
  selectedId,
  onMarkerClick,
  onMapClick,
  height = 320,
  singleZoom = 14,
}: OsmMapProps) {
  const t = useT();
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // What the person did with the map (pan / zoom). It is dropped when the set of pins changes, so the map re-fits.
  const fitKey = markers.map((m) => `${m.id}@${m.latitude},${m.longitude}`).join('|');
  const [moved, setMoved] = useState<{ key: string; view: View } | null>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number; zoom: number; travelled: number } | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const view: View | null =
    width === 0 ? null : moved && moved.key === fitKey ? moved.view : fitView(markers, width, height, singleZoom);

  function setView(next: View) {
    setMoved({ key: fitKey, view: { ...next, zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next.zoom)) } });
  }

  function zoomBy(step: number) {
    if (view) setView({ ...view, zoom: view.zoom + step });
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!view || (e.target as HTMLElement).closest('button, a')) return;
    const c = toPixel(view.latitude, view.longitude, view.zoom);
    drag.current = { x: e.clientX, y: e.clientY, px: c.x, py: c.y, zoom: view.zoom, travelled: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.travelled = Math.max(d.travelled, Math.abs(dx) + Math.abs(dy));
    if (d.travelled > 4) setView({ ...fromPixel(d.px - dx, d.py - dy, d.zoom), zoom: d.zoom });
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    drag.current = null;
    if (!d || !view || d.travelled > 4 || !onMapClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const c = toPixel(view.latitude, view.longitude, view.zoom);
    const p = fromPixel(
      c.x + (e.clientX - rect.left - width / 2),
      c.y + (e.clientY - rect.top - height / 2),
      view.zoom,
    );
    onMapClick(Number(p.latitude.toFixed(6)), Number(p.longitude.toFixed(6)));
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!view || e.target !== e.currentTarget) return;
    const c = toPixel(view.latitude, view.longitude, view.zoom);
    const step = 80;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (e.key === '+' || e.key === '=') zoomBy(1);
    else if (e.key === '-' || e.key === '_') zoomBy(-1);
    else if (moves[e.key]) {
      setView({ ...fromPixel(c.x + moves[e.key][0], c.y + moves[e.key][1], view.zoom), zoom: view.zoom });
    } else return;
    e.preventDefault();
  }

  const tiles: { key: string; src: string; left: number; top: number }[] = [];
  const pins: { marker: MapMarker; left: number; top: number }[] = [];
  if (view) {
    const c = toPixel(view.latitude, view.longitude, view.zoom);
    const originX = c.x - width / 2;
    const originY = c.y - height / 2;
    const count = 2 ** view.zoom;
    for (let x = Math.floor(originX / TILE); x <= Math.floor((originX + width) / TILE); x++) {
      for (let y = Math.floor(originY / TILE); y <= Math.floor((originY + height) / TILE); y++) {
        if (y < 0 || y >= count) continue;
        const wrapped = ((x % count) + count) % count;
        tiles.push({
          key: `${view.zoom}/${x}/${y}`,
          src: `https://tile.openstreetmap.org/${view.zoom}/${wrapped}/${y}.png`,
          left: x * TILE - originX,
          top: y * TILE - originY,
        });
      }
    }
    for (const marker of markers) {
      const p = toPixel(marker.latitude, marker.longitude, view.zoom);
      pins.push({ marker, left: p.x - originX, top: p.y - originY });
    }
  }

  return (
    <div
      ref={boxRef}
      className={styles.map}
      style={{ height }}
      role="group"
      aria-label={ariaLabel}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onKeyDown={onKeyDown}
    >
      {tiles.map((tile) => (
        // eslint-disable-next-line @next/next/no-img-element -- many small remote map tiles; next/image does not fit
        <img
          key={tile.key}
          className={styles.tile}
          src={tile.src}
          alt=""
          width={TILE}
          height={TILE}
          draggable={false}
          style={{ left: tile.left, top: tile.top }}
        />
      ))}

      {pins.map(({ marker, left, top }) => {
        const selected = marker.id === selectedId;
        return (
          <button
            key={marker.id}
            type="button"
            className={[styles.pin, styles[marker.tone ?? 'brand'], selected && styles.selected]
              .filter(Boolean)
              .join(' ')}
            style={{ left, top }}
            aria-label={marker.label}
            aria-pressed={onMarkerClick ? selected : undefined}
            title={marker.label}
            onClick={() => onMarkerClick?.(marker.id)}
          />
        );
      })}

      {pins
        .filter(({ marker }) => marker.id === selectedId)
        .map(({ marker, left, top }) => (
          <span key={marker.id} className={styles.pinLabel} style={{ left, top }}>
            {marker.label}
          </span>
        ))}

      <div className={styles.controls}>
        <button type="button" onClick={() => zoomBy(1)} aria-label={t('map.zoomIn')}>
          +
        </button>
        <button type="button" onClick={() => zoomBy(-1)} aria-label={t('map.zoomOut')}>
          −
        </button>
      </div>

      <a
        className={styles.credit}
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
      >
        © OpenStreetMap contributors
      </a>
    </div>
  );
}
