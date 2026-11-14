/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The extension calls these routes cross-origin; CORS is handled per-route in
  // lib/http.ts using an explicit allowlist rather than a wildcard.
  poweredByHeader: false,
}

export default nextConfig
