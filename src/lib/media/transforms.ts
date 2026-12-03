import { ensureHttpsCloudinaryUrl } from '@/lib/media/urls'

/**
 * Pure URL helper for responsive Cloudinary portrait crops (no Node SDK imports).
 * Falls back cleanly for non-Cloudinary local or external URLs.
 */
export function buildCloudinaryPortraitSrcSet(
  secureUrl: string,
  smallWidth = 360
): {
  src: string
  src2x: string
  srcSet: string
  isCloudinary: boolean
} {
  const safeUrl = ensureHttpsCloudinaryUrl(secureUrl)
  const doubleWidth = smallWidth * 2
  const cloudinaryMatch = safeUrl.match(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/i
  )

  if (!cloudinaryMatch) {
    return {
      src: safeUrl,
      src2x: safeUrl,
      srcSet: `${safeUrl} ${smallWidth}w`,
      isCloudinary: false,
    }
  }

  const prefix = cloudinaryMatch[1]!
  const remainder = cloudinaryMatch[2]!
  // Strip any existing transformation segments before the version (v123/) or public_id
  const assetPathMatch = remainder.match(/(v\d+\/.+)$/)
  const assetPath = assetPathMatch ? assetPathMatch[1]! : remainder

  const makeUrl = (w: number) => `${prefix}c_fill,g_auto,ar_3:4,f_auto,q_auto,w_${w}/${assetPath}`
  const src = makeUrl(smallWidth)
  const src2x = makeUrl(doubleWidth)

  return {
    src,
    src2x,
    srcSet: `${src} ${smallWidth}w, ${src2x} ${doubleWidth}w`,
    isCloudinary: true,
  }
}
