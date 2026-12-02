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
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url
  }
  const parts = url.split('/upload/')
  if (parts.length !== 2) return url
  const [prefix, rest] = parts
  if (!prefix || !rest) return url

  // Avoid double-transforming URLs that already contain f_auto or q_auto
  if (rest.startsWith('f_auto') || rest.includes('/f_auto')) {
    return url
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

export function isRemoteImageHost(url: string): boolean {
  return url.startsWith('https://') || url.startsWith('http://') || url.startsWith('/')
}
