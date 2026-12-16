import type { NextConfig } from 'next';

/**
 * Where the Spring Boot backend runs, seen from the Next.js server (never sent to the browser).
 * The browser calls /api/v1/* on this site and Next.js forwards it there, so the tms_session and XSRF-TOKEN
 * cookies stay first-party (PDD section 9, risk R10). Empty = no forwarding (mock mode, or the browser calls
 * NEXT_PUBLIC_API_URL directly).
 */
const BACKEND_URL = (process.env.BACKEND_URL ?? '').replace(/\/+$/, '');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Don't advertise the framework in response headers.
  poweredByHeader: false,
  async rewrites() {
    if (!BACKEND_URL) return [];
    return [{ source: '/api/v1/:path*', destination: `${BACKEND_URL}/api/v1/:path*` }];
  },
};

export default nextConfig;
