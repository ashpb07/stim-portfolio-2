import type { PublicProject } from '@/lib/services/public-content'

const PREVIEW_CATEGORIES = [
  'Web Platform',
  'Design System',
  'Mobile Product',
  'Brand Identity',
  'AI Workflow',
] as const

const PREVIEW_TITLES = [
  'Sample Project One Overview',
  'Sample Project Two Interface',
  'Sample Project Three Architecture',
  'Sample Project Four Experience',
  'Sample Project Five Platform',
  'Sample Project Six Dashboard',
  'Sample Project Seven Commerce',
  'Sample Project Eight Analytics',
  'Sample Project Nine Automation',
  'Sample Project Ten Launchpad',
] as const

const PREVIEW_GRADIENTS: ReadonlyArray<[string, string, string]> = [
  ['#0b2545', '#0071e3', '#34aadc'],
  ['#091e3a', '#1d4ed8', '#60a5fa'],
  ['#111827', '#0284c7', '#38bdf8'],
  ['#0f172a', '#005bb5', '#34aadc'],
  ['#08254a', '#2563eb', '#93c5fd'],
]

function buildGenericGradientDataUri(index: number): string {
  const [c1, c2, c3] = PREVIEW_GRADIENTS[index % PREVIEW_GRADIENTS.length]!
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="560" viewBox="0 0 420 560">',
    '<defs>',
    `<linearGradient id="g${index}" x1="0" y1="0" x2="1" y2="1">`,
    `<stop offset="0%" stop-color="${c1}"/>`,
    `<stop offset="55%" stop-color="${c2}"/>`,
    `<stop offset="100%" stop-color="${c3}"/>`,
    '</linearGradient>',
    '</defs>',
    `<rect width="420" height="560" fill="url(#g${index})"/>`,
    '<circle cx="290" cy="190" r="110" fill="rgba(255,255,255,0.12)"/>',
    '<circle cx="150" cy="390" r="140" fill="rgba(255,255,255,0.08)"/>',
    '</svg>',
  ].join('')
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export function createDevPreviewProjects(count = 10): PublicProject[] {
  return Array.from({ length: count }, (_, idx) => {
    const num = String(idx + 1).padStart(2, '0')
    const title = PREVIEW_TITLES[idx % PREVIEW_TITLES.length]!
    const category = PREVIEW_CATEGORIES[idx % PREVIEW_CATEGORIES.length]!
    const dataUri = buildGenericGradientDataUri(idx)

    return {
      id: `dev-preview-project-${num}`,
      slug: `preview-project-${num}`,
      numberLabel: num,
      category,
      title,
      summary: `Generic preview placeholder ${num}.`,
      description: `Local development preview item ${num}.`,
      clientName: null,
      projectUrl: null,
      deliverables: [],
      featured: true,
      status: 'published',
      media: [
        {
          id: `dev-preview-media-${num}`,
          slot: 'c2',
          asset: {
            id: null,
            url: dataUri,
            resourceType: 'image',
            altText: `Generic gradient preview ${num}`,
            posterUrl: null,
            captionsUrl: null,
            width: 420,
            height: 560,
          },
        },
      ],
    }
  })
}

export function resolveDevPreviewProjects(
  previewParam: string | string[] | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV
): PublicProject[] | null {
  if (nodeEnv !== 'development') {
    return null
  }
  const flag = Array.isArray(previewParam) ? previewParam[0] : previewParam
  if (flag !== '1') {
    return null
  }
  return createDevPreviewProjects(10)
}
