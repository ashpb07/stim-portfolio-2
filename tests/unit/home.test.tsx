import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Penguin from '@/components/public/Penguin'
import Contact from '@/sections/Contact'
import Services from '@/sections/Services'
import Projects from '@/sections/Projects'
import Pricing from '@/sections/Pricing'
import Team from '@/sections/Team'
import Navbar from '@/components/public/Navbar'
import Footer from '@/components/public/Footer'
import { buildPasswordResetEmail } from '@/lib/email/resend'
import { buildLeadConfirmationEmail } from '@/lib/leads/service'

describe('Public sections and branding rendering', () => {
  it('renders Penguin instances with unique SVG gradient IDs', () => {
    const { container } = render(
      <div>
        <Penguin size={28} />
        <Penguin size={28} />
      </div>
    )
    const gradients = container.querySelectorAll('radialGradient[id$="-pg-body"]')
    expect(gradients).toHaveLength(2)
    expect(gradients[0]?.id).not.toBe(gradients[1]?.id)
  })

  it('renders Services section items from props', () => {
    render(
      <Services
        items={[
          {
            id: 's1',
            slug: 'web-design',
            numberLabel: '01',
            name: 'Web Design & Development',
            description: 'Fast modern products.',
            tags: [],
            previewMedia: [],
          },
          {
            id: 's2',
            slug: 'ai',
            numberLabel: '02',
            name: 'AI & Automation',
            description: 'Intelligent systems.',
            tags: [],
            previewMedia: [],
          },
        ]}
      />
    )
    expect(screen.getByText('Web Design & Development')).toBeInTheDocument()
    expect(screen.getByText('AI & Automation')).toBeInTheDocument()
  })

  it('hides Projects, Pricing, Team, and empty social links cleanly when unpublished/empty', () => {
    const { container } = render(
      <>
        <Navbar
          visibleSections={{
            about: true,
            services: true,
            projects: false,
            pricing: false,
            team: false,
            testimonials: false,
            contact: true,
          }}
        />
        <Projects items={[]} />
        <Pricing plans={[]} />
        <Team members={[]} />
        <Footer
          socialLinks={{}}
          visibleSections={{
            about: true,
            services: true,
            projects: false,
            pricing: false,
            team: false,
            testimonials: false,
            contact: true,
          }}
        />
      </>
    )

    expect(screen.queryByRole('link', { name: 'Projects' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Pricing' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Team' })).not.toBeInTheDocument()
    expect(container.querySelector('a[href="#"]')).toBeNull()
  })

  it('validates Contact inputs with Zod without faking success', () => {
    render(<Contact formToken="1700000000000.abcdef" />)
    fireEvent.click(screen.getByRole('button', { name: /send message/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please enter your name (at least 2 characters).'
    )
  })

  it('renders official Navbar/Footer brand logos and email templates with logo-full', () => {
    render(
      <>
        <Navbar />
        <Footer />
      </>
    )

    expect(screen.getByAltText('Stim Solutions')).toBeInTheDocument()
    expect(screen.getByAltText('Stim Solutions — Build. Scale. Grow.')).toBeInTheDocument()

    const resetMail = buildPasswordResetEmail('https://example.com/reset', 'Alex')
    expect(resetMail.html).toContain('/brand/generated/logo-full.png')
    expect(resetMail.html).toContain('alt="Stim Solutions — Build. Scale. Grow."')
    expect(resetMail.text).toContain('Stim Solutions — Build. Scale. Grow.')

    const leadMail = buildLeadConfirmationEmail({ name: 'Sam', projectType: 'Web' })
    expect(leadMail.html).toContain('/brand/generated/logo-full.png')
    expect(leadMail.text).toContain('Stim Solutions — Build. Scale. Grow.')
  })
})
