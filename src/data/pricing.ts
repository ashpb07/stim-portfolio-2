export interface PricingPlan {
  readonly name: string
  readonly price: string
  readonly sub: string
  readonly desc: string
  readonly features: readonly string[]
  readonly featured: boolean
}

export const PLANS: readonly PricingPlan[] = [
  {
    name: 'Starter',
    price: '$1,499',
    sub: '/ project',
    desc: 'For businesses getting their digital presence off the ground.',
    features: [
      'Landing Page Design',
      'Mobile Responsive',
      'Basic SEO Setup',
      '2 Revision Rounds',
      '2 Week Delivery',
    ],
    featured: false,
  },
  {
    name: 'Growth',
    price: '$4,999',
    sub: '/ project',
    desc: 'Complete solution for companies ready to scale their digital presence.',
    features: [
      'Custom Web App / Site',
      'Brand Identity Package',
      'UX Research & Prototyping',
      '5 Revision Rounds',
      'CMS Integration',
      '1 Month Support',
    ],
    featured: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    sub: '/ quote',
    desc: 'Dedicated team and tailored solutions for large-scale projects.',
    features: [
      'Full-Stack Development',
      'Mobile App (iOS & Android)',
      'AI / Automation Integration',
      'Unlimited Revisions',
      'Dedicated Team',
      'Ongoing Retainer Option',
    ],
    featured: false,
  },
]
