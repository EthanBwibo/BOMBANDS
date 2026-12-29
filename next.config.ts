import type { NextConfig } from 'next'

// Vercel serves the site from the domain root, so no base path is needed.
// To host under a sub-path (e.g. GitHub Pages at /repo-name), set
// NEXT_PUBLIC_BASE_PATH=/repo-name at build time.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

const nextConfig: NextConfig = {
  output: 'export',
  basePath,
  images: { unoptimized: true },
}

export default nextConfig
