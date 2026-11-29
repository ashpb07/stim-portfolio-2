export interface ServiceItem {
  readonly num: string
  readonly name: string
  readonly desc: string
}

export const SERVICES: readonly ServiceItem[] = [
  {
    num: '01',
    name: 'Web Design & Development',
    desc: 'From pixel-perfect landing pages to full-stack web apps — fast, modern, conversion-focused products that perform.',
  },
  {
    num: '02',
    name: 'UI / UX Design',
    desc: 'Research-driven design that puts users first. Wireframes, prototypes, and polished interfaces that delight and convert.',
  },
  {
    num: '03',
    name: 'Mobile Applications',
    desc: 'Native and cross-platform mobile experiences built for performance and elegance across iOS and Android.',
  },
  {
    num: '04',
    name: 'Branding & Identity',
    desc: 'Cohesive visual identities — logos, systems, guidelines — that communicate your brand with clarity and purpose.',
  },
  {
    num: '05',
    name: 'AI & Automation',
    desc: 'Intelligent systems and workflow automations that give your business a genuine competitive edge.',
  },
]
