import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Penguin from '@/components/public/Penguin'
import Contact from '@/sections/Contact'
import Services from '@/sections/Services'

describe('Phase 1 migration unit tests', () => {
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

  it('renders Services section items', () => {
    render(<Services />)
    expect(screen.getByText('Web Design & Development')).toBeInTheDocument()
    expect(screen.getByText('AI & Automation')).toBeInTheDocument()
  })

  it('does not fake success when submitting Contact in Phase 1', () => {
    render(<Contact />)
    fireEvent.click(screen.getByRole('button', { name: /send message/i }))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Please fill in your name, email address, and message.'
    )

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Jane' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jane@example.com' } })
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Hello' } })
    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    expect(screen.queryByText('Message Sent')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('not connected yet')
  })
})
