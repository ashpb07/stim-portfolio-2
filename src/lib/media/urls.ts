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
