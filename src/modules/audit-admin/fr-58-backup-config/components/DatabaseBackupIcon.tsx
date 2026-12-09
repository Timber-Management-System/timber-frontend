import type { SVGProps } from 'react';

export function DatabaseBackupIcon({
  size = 18,
  ...rest
}: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 25 25"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
      {...rest}
    >
      {/* Database */}
      <ellipse cx="10" cy="5" rx="7" ry="2.5" />
      <path d="M3 5v10c0 1.38 3.13 2.5 7 2.5" />
      <path d="M17 5v4" />
      <path d="M3 10c0 1.38 3.13 2.5 7 2.5" />
      <path d="M3 15c0 1.38 3.13 2.5 7 2.5" />

      {/* Restore arrow */}
      <path d="M16.5 12.5a5.5 5.5 0 1 1-3.8 5.2" />
      <path d="M12.5 14.5v3.5H16" />
    </svg>
  );
}
