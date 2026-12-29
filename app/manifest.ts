import type { MetadataRoute } from 'next'
import { basePath } from '@/lib/basePath'
import { SITE_DESCRIPTION, SITE_NAME, THEME_COLOR } from '@/lib/siteMeta'

// Built once into manifest.webmanifest: the site is a static export.
export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    start_url: `${basePath}/`,
    scope: `${basePath}/`,
    display: 'standalone',
    background_color: '#fbf6ec',
    theme_color: THEME_COLOR,
    categories: ['games', 'entertainment', 'education'],
    icons: [
      { src: `${basePath}/icons/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `${basePath}/icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `${basePath}/icons/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
