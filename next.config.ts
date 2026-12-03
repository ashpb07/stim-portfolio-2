import type { NextConfig } from 'next'

const isDev = process.env.NODE_ENV !== 'production'
const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim()

if (!cloudName) {
  throw new Error(
    'CLOUDINARY_CLOUD_NAME environment variable is required to build next.config.ts (res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/**).'
  )
}

const cloudinaryOrigin = `https://res.cloudinary.com/${cloudName}/`

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${cloudinaryOrigin} https://motionsites.ai https://shrug-person-78902957.figma.site https://images.higgs.ai`,
  `media-src 'self' blob: ${cloudinaryOrigin}`,
  `connect-src 'self' https://api.cloudinary.com ${cloudinaryOrigin}`,
  "font-src 'self' data:",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

const securityHeaders = [
  { key: 'Content-Security-Policy', value: cspDirectives },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]

const noIndexHeaders = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]

const indexingEnabledInBuild =
  process.env.ALLOW_INDEXING?.trim().toLowerCase() === 'true' &&
  (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production')

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // Cloudinary transform URLs already apply f_auto,q_auto,c_fill and responsive widths.
    // Disabling Next.js image proxy avoids double-optimizing assets and unnecessary Vercel Image Optimization quota usage.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: `/${cloudName}/**`,
      },
      {
        protocol: 'https',
        hostname: 'motionsites.ai',
      },
      {
        protocol: 'https',
        hostname: 'shrug-person-78902957.figma.site',
      },
      {
        protocol: 'https',
        hostname: 'images.higgs.ai',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/favicon.ico',
        destination: '/brand/generated/favicon.ico',
        permanent: false,
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: indexingEnabledInBuild ? securityHeaders : [...securityHeaders, ...noIndexHeaders],
      },
      {
        source: '/admin/:path*',
        headers: noIndexHeaders,
      },
      {
        source: '/login',
        headers: noIndexHeaders,
      },
      {
        source: '/forgot-password',
        headers: noIndexHeaders,
      },
      {
        source: '/reset-password',
        headers: noIndexHeaders,
      },
      {
        source: '/accept-invite',
        headers: noIndexHeaders,
      },
    ]
  },
}

export default nextConfig
