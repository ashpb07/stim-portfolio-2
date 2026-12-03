import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Stim Solutions',
    short_name: 'Stim Solutions',
    description: 'Stim Solutions — Build. Scale. Grow.',
    start_url: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#000000',
    icons: [
      {
        src: '/brand/generated/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/brand/generated/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/brand/generated/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
