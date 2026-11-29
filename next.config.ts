import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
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
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
  },
}

export default nextConfig
