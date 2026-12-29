export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

/** Absolute URL to a page on whatever domain the site is currently served from. */
export function siteUrl(path: string): string {
  return `${window.location.origin}${basePath}${path}`
}
