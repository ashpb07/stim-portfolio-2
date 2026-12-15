import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import {
  getCloudinaryAnimatedVideoUrl,
  getCloudinaryPosterUrl,
  isCloudinaryGifUrl,
} from '@/lib/media/urls'
import Marquee from '@/sections/Marquee'
import type { PublicMarqueeItem } from '@/lib/services/public-content'

let mockReducedMotion = false

vi.mock('framer-motion', async () => {
  const actual = await vi.importActual<typeof import('framer-motion')>('framer-motion')
  return {
    ...actual,
    useReducedMotion: () => mockReducedMotion,
  }
})

function makeItem(
  id: string,
  row: 1 | 2,
  url: string,
  resourceType: 'image' | 'video' = 'image',
  altText = `Work ${id}`
): PublicMarqueeItem {
  return {
    id,
    row,
    asset: {
      id,
      url,
      resourceType,
      altText,
      posterUrl: null,
      captionsUrl: null,
      width: 420,
      height: 270,
    },
  }
}

describe('Cloudinary animated/video helpers', () => {
  it('detects Cloudinary GIF URLs and builds MP4 + poster URLs', () => {
    const gifUrl = 'https://res.cloudinary.com/demo/image/upload/v1/sample.gif'
    expect(isCloudinaryGifUrl(gifUrl)).toBe(true)
    expect(isCloudinaryGifUrl('https://res.cloudinary.com/demo/image/upload/v1/sample.png')).toBe(
      false
    )
    expect(getCloudinaryAnimatedVideoUrl(gifUrl, 420)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_mp4,q_auto,w_420,c_limit/v1/sample.mp4'
    )
    expect(getCloudinaryPosterUrl(gifUrl, 420)).toBe(
      'https://res.cloudinary.com/demo/image/upload/so_0,f_auto,q_auto,w_420,c_limit/v1/sample.jpg'
    )
  })
})

describe('Marquee component', () => {
  beforeEach(() => {
    mockReducedMotion = false
  })

  it('hides the entire section including its heading when items are empty', () => {
    const { container } = render(<Marquee items={[]} />)
    expect(container.firstChild).toBeNull()
    expect(screen.queryByText(/Our Work in Motion/i)).toBeNull()
  })

  it('renders marquee images eagerly inside sized frames without loading="lazy"', () => {
    const items = [
      makeItem(
        't1',
        1,
        'https://res.cloudinary.com/demo/image/upload/v1/one.png',
        'image',
        'Tile One'
      ),
      makeItem(
        't2',
        2,
        'https://res.cloudinary.com/demo/image/upload/v1/two.png',
        'image',
        'Tile Two'
      ),
    ]
    const { container } = render(<Marquee items={items} />)
    expect(screen.getByText('Our Work in Motion')).toBeTruthy()
    const imgs = container.querySelectorAll('img.mq-tile')
    expect(imgs.length).toBeGreaterThanOrEqual(2)
    for (const img of imgs) {
      expect(img.getAttribute('loading')).toBe('eager')
    }
  })

  it('removes a broken tile cleanly on error and hides the section if all tiles fail', () => {
    const items = [
      makeItem(
        'good',
        1,
        'https://res.cloudinary.com/demo/image/upload/v1/good.png',
        'image',
        'Good Tile'
      ),
      makeItem('bad', 1, '/broken-tile.png', 'image', 'Broken Tile'),
    ]
    const { container } = render(<Marquee items={items} />)
    const badImgs = screen.getAllByAltText('Broken Tile')
    expect(badImgs.length).toBeGreaterThan(0)
    fireEvent.error(badImgs[0]!)
    expect(screen.queryAllByAltText('Broken Tile')).toHaveLength(0)
    expect(screen.getAllByAltText('Good Tile').length).toBeGreaterThan(0)

    const goodImgs = screen.getAllByAltText('Good Tile')
    fireEvent.error(goodImgs[0]!)
    expect(container.firstChild).toBeNull()
  })

  it('renders muted looping video for Cloudinary video/gif tiles and static poster under reduced motion', () => {
    const items = [
      makeItem(
        'vid',
        1,
        'https://res.cloudinary.com/demo/video/upload/v1/reel.mp4',
        'video',
        'Motion Reel'
      ),
    ]
    const { container, rerender } = render(<Marquee items={items} />)
    const videos = container.querySelectorAll('video.mq-tile')
    expect(videos.length).toBeGreaterThan(0)
    const video = videos[0] as HTMLVideoElement
    expect(video.muted).toBe(true)
    expect(video.loop).toBe(true)
    expect(video.playsInline).toBe(true)
    expect(video.getAttribute('poster')).toContain('so_0,f_auto,q_auto,w_420,c_limit')

    mockReducedMotion = true
    rerender(<Marquee items={items} />)
    expect(container.querySelectorAll('video.mq-tile')).toHaveLength(0)
    const fallbackImg = screen.getAllByAltText('Motion Reel')[0] as HTMLImageElement
    expect(fallbackImg.getAttribute('src')).toContain('so_0,f_auto,q_auto,w_420,c_limit')
  })
})
