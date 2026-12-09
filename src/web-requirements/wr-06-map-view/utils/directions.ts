/**
 * WR-06: a Google Maps directions link to a point. Opens the Google Maps app on phones and the
 * website elsewhere, with the route from the person's current location (no API key needed).
 * https://developers.google.com/maps/documentation/urls/get-started#directions-action
 */
export function directionsUrl(latitude: number, longitude: number): string {
  const lat = Number(latitude.toFixed(6));
  const lng = Number(longitude.toFixed(6));
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** True when the point can be used for directions (both numbers, inside the world). */
export function hasLocation(latitude: unknown, longitude: unknown): latitude is number {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180 &&
    !(latitude === 0 && longitude === 0)
  );
}
