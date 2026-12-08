'use client';

import { buttonClassName } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { directionsUrl, hasLocation } from '../utils/directions';

/**
 * "Get directions" button: opens Google Maps in a new tab with the route to the point.
 * Renders nothing when the record has no usable location.
 */
export function DirectionsLink({
  latitude,
  longitude,
  name,
  variant = 'secondary',
  size = 'md',
}: {
  latitude: number | null | undefined;
  longitude: number | null | undefined;
  /** Shown to screen readers: "Get directions to Ratnapura South Lot A". */
  name: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const t = useT();
  if (!hasLocation(latitude, longitude)) return null;
  return (
    <a
      href={directionsUrl(latitude, longitude as number)}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClassName({ variant, size })}
      aria-label={t('map.directionsTo', { name })}
    >
      <Icon name="mapPin" size={16} />
      {t('map.directions')}
    </a>
  );
}
