export interface TeamMember {
  readonly name: string
  readonly role: string
  readonly icon: string
  readonly bio: string
}

export const TEAM: readonly TeamMember[] = [
  {
    name: 'Alex Chen',
    role: 'Creative Director',
    icon: '🎨',
    bio: '10 years shaping brand identities for global companies.',
  },
  {
    name: 'Maya Patel',
    role: 'Lead Developer',
    icon: '💻',
    bio: 'Full-stack engineer obsessed with performance and craft.',
  },
  {
    name: 'Jordan Lee',
    role: 'UX Strategist',
    icon: '🔍',
    bio: 'Research-led design that converts and retains users.',
  },
  {
    name: 'Sam Rivera',
    role: 'Motion & 3D',
    icon: '✨',
    bio: 'Bringing brands to life through motion and dimension.',
  },
]
