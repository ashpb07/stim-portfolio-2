import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Contact from '@/sections/Contact'
import Services from '@/sections/Services'
import Projects from '@/sections/Projects'
import Pricing from '@/sections/Pricing'
import Team from '@/sections/Team'
import About from '@/sections/About'
import Navbar from '@/components/public/Navbar'
import Footer from '@/components/public/Footer'
import { buildPasswordResetEmail } from '@/lib/email/resend'
import { buildLeadConfirmationEmail } from '@/lib/leads/service'

describe('Public sections and branding rendering', () => {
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
            process: false,
            services: true,
            products: false,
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
            process: false,
            services: true,
            products: false,
            projects: false,
            pricing: false,
            team: false,
            testimonials: false,
            contact: true,
          }}
        />
      </>
    )

    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }))
    expect(screen.queryByRole('link', { name: /process/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /products/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /projects/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /pricing/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /team/i })).not.toBeInTheDocument()
    expect(container.querySelector('a[href="#"]')).toBeNull()
  })

  it('orders Navbar overlay links as Process -> Services -> Products -> Projects when visible', () => {
    render(
      <Navbar
        visibleSections={{
          about: true,
          process: true,
          services: true,
          products: true,
          projects: true,
          pricing: false,
          team: false,
          testimonials: false,
          contact: true,
        }}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }))
    const links = Array.from(
      document.querySelectorAll('nav[aria-label="Overlay navigation"] a')
    ).map((a) => a.getAttribute('href'))
    expect(links).toEqual(['#about', '#process', '#services', '#products', '#projects', '#contact'])
  })

  it('renders Contact without inline form inputs and exposes Start a Project trigger', () => {
    const { container } = render(<Contact contactEmail="hello@stimsolutions.com" />)
    expect(container.querySelector('#contact form')).toBeNull()
    expect(screen.getByRole('link', { name: /start a project/i })).toHaveAttribute(
      'href',
      '#contact'
    )
    expect(screen.getByRole('link', { name: /email us/i })).toHaveAttribute(
      'href',
      'mailto:hello@stimsolutions.com'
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

  it('renders About section without a Start a Project CTA button', () => {
    const { container } = render(
      <About
        eyebrow="About Us"
        title="About Us"
        text="Stim Solutions crafts bold digital experiences."
        decorativeImages={{ moon: null, p59: null, lego: null, grp: null }}
      />
    )
    const about = container.querySelector('#about')
    expect(about).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'About Us' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /start a project/i })).toBeNull()
    expect(about?.querySelectorAll('a, button')).toHaveLength(0)
  })
})
