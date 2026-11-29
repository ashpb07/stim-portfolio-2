const CF =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2F'
const Q = '&w=1280&q=85'

export interface ProjectItem {
  readonly num: string
  readonly category: string
  readonly name: string
  readonly desc: string
  readonly imgs: {
    readonly c1a: string
    readonly c1b: string
    readonly c2: string
  }
}

export const PROJECTS: readonly ProjectItem[] = [
  {
    num: '01',
    category: 'Fintech Platform',
    name: 'NovaPay Dashboard',
    desc: 'A complete digital banking experience — real-time analytics, dark UI, and seamless onboarding flows.',
    imgs: {
      c1a: `${CF}hf_20260412_055344_5eff02e0-87a5-41ce-b64f-eb08da8f33db.png${Q}`,
      c1b: `${CF}hf_20260412_055431_11d841fd-8b41-46a5-82e4-b04f2407a7d8.png${Q}`,
      c2: `${CF}hf_20260412_055451_e317bf2d-28d4-48cc-86b0-6f72f25b6327.png${Q}`,
    },
  },
  {
    num: '02',
    category: 'Brand Identity',
    name: 'Aura Brand System',
    desc: 'A full visual identity system for a luxury lifestyle brand — logo, motion guidelines, and campaign assets.',
    imgs: {
      c1a: `${CF}hf_20260412_055654_911201c5-36d9-4bc6-bac7-331adfce159f.png${Q}`,
      c1b: `${CF}hf_20260412_055723_5ceda0b8-d9c2-4665-b2e3-83ba19ba76d1.png${Q}`,
      c2: `${CF}hf_20260412_055753_adc5dcbd-a8e6-49c0-b43a-9b030d835cea.png${Q}`,
    },
  },
  {
    num: '03',
    category: 'Web Platform',
    name: 'Solaris Digital',
    desc: 'A high-performance web platform for a digital-first enterprise — scalable architecture and animated UI.',
    imgs: {
      c1a: `${CF}hf_20260412_055759_963cfb0b-4bd1-4b0f-9d0a-09bd6cf95b2f.png${Q}`,
      c1b: `${CF}hf_20260412_060108_438f781a-9846-4dcc-89ab-c4e6cb830f5b.png${Q}`,
      c2: `${CF}hf_20260412_055818_9d062121-ad7e-46b9-999a-1a6a692ef1ee.png${Q}`,
    },
  },
]
