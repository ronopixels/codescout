import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  /* config options here */
  rewrites: async () => {
    return [
      {
        source: '/api/:path((?!auth).*)',
        destination: process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:5328/api/:path*' : '/api/',
      },
    ]
  },
}

export default nextConfig
