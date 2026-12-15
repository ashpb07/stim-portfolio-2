export function ensureHttpsCloudinaryUrl(url: string): string {
  return url.replace(/^http:\/\/(res\.cloudinary\.com\/)/i, 'https://$1')
}

export function optimizeCloudinaryUrl(
  url: string,
  options: {
    width?: number
    height?: number
    crop?: 'limit' | 'fill'
    quality?: string
    format?: string
  } = {}
): string {
  const safeUrl = ensureHttpsCloudinaryUrl(url)
  if (!safeUrl.includes('res.cloudinary.com') || !safeUrl.includes('/upload/')) {
    return safeUrl
  }
  const parts = safeUrl.split('/upload/')
  if (parts.length !== 2) return safeUrl
  const [prefix, rest] = parts
  if (!prefix || !rest) return safeUrl

  // Avoid double-transforming URLs that already contain f_auto or q_auto
  if (rest.startsWith('f_auto') || rest.includes('/f_auto')) {
    return safeUrl
  }

  const transforms: string[] = [`f_${options.format ?? 'auto'}`, `q_${options.quality ?? 'auto'}`]
  if (options.width) {
    transforms.push(`w_${options.width}`)
  }
  if (options.height) {
    transforms.push(`h_${options.height}`)
  }
  if (options.width || options.height) {
    transforms.push(`c_${options.crop ?? 'limit'}`)
  }
  return `${prefix}/upload/${transforms.join(',')}/${rest}`
}

export function isCloudinaryGifUrl(url: string): boolean {
  return url.includes('res.cloudinary.com') && url.includes('/upload/') && /\.gif(\?|$)/i.test(url)
}

export function getCloudinaryAnimatedVideoUrl(url: string, width = 420): string {
  const safeUrl = ensureHttpsCloudinaryUrl(url)
  if (!isCloudinaryGifUrl(safeUrl)) {
    return optimizeCloudinaryUrl(safeUrl, { width })
  }
  const [withoutQuery, query] = safeUrl.split('?')
  if (!withoutQuery) return safeUrl
  const parts = withoutQuery.split('/upload/')
  if (parts.length !== 2) return safeUrl
  const [prefix, rest] = parts
  if (!prefix || !rest) return safeUrl
  const mp4Rest = rest.replace(/\.gif$/i, '.mp4')
  const suffix = query ? `?${query}` : ''
  return `${prefix}/upload/f_mp4,q_auto,w_${width},c_limit/${mp4Rest}${suffix}`
}

export function getCloudinaryPosterUrl(url: string, width = 420): string | undefined {
  const safeUrl = ensureHttpsCloudinaryUrl(url)
  if (!safeUrl.includes('res.cloudinary.com') || !safeUrl.includes('/upload/')) {
    return undefined
  }
  const [withoutQuery, query] = safeUrl.split('?')
  if (!withoutQuery) return undefined
  const parts = withoutQuery.split('/upload/')
  if (parts.length !== 2) return undefined
  const [prefix, rest] = parts
  if (!prefix || !rest) return undefined
  const jpgRest = rest.replace(/\.[a-z0-9]+$/i, '.jpg')
  const suffix = query ? `?${query}` : ''
  return `${prefix}/upload/so_0,f_auto,q_auto,w_${width},c_limit/${jpgRest}${suffix}`
}
