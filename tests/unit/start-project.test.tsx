import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import StartProjectDialog from '@/components/public/StartProjectDialog'
import { buildLeadsCsv } from '@/lib/leads/csv'
import { buildLeadAdminNotificationEmail, buildLeadConfirmationEmail } from '@/lib/leads/service'
import {
  INITIAL_START_PROJECT_DRAFT,
  activateStartProjectStep,
  advanceStartProjectStep,
  buildProjectTypeOptions,
  computeProgressScale,
  getStepState,
  isStartProjectDraftDirty,
  resolveProjectTypeString,
  toggleProjectChip,
  validateStartProjectStep,
} from '@/lib/start-project/steps'
import { contactSubmissionSchema } from '@/lib/validation/leads'

function ControlledDialogHarness({
  serviceTitles = ['Web Design & Development', 'AI & Automation'],
  onClose = vi.fn(),
  onDiscard = vi.fn(),
}: {
  serviceTitles?: string[]
  onClose?: () => void
  onDiscard?: () => void
}) {
  const [draft, setDraft] = useState(INITIAL_START_PROJECT_DRAFT)
  const [stepState, setStepState] = useState({ currentStep: 0, maxReachedStep: 0 })
  const [submitted, setSubmitted] = useState(false)
  const [formToken, setFormToken] = useState('1700000000000.testtoken')

  return (
    <StartProjectDialog
      open={true}
      tagline="Build. Scale. Grow."
      serviceTitles={serviceTitles}
      draft={draft}
      onDraftChange={setDraft}
      currentStep={stepState.currentStep}
      maxReachedStep={stepState.maxReachedStep}
      onStepStateChange={setStepState}
      submitted={submitted}
      onSubmittedChange={setSubmitted}
      formToken={formToken}
      onFormTokenChange={setFormToken}
      triggerEl={null}
      onClose={onClose}
      onDiscard={onDiscard}
    />
  )
}

describe('Start a Project step state machine, schema, exports & dialog UI', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('builds chip options from published services plus Other, or Other fallback when empty', () => {
    expect(buildProjectTypeOptions(['Web Design', 'AI & Automation', 'Web Design'])).toEqual({
      chips: ['Web Design', 'AI & Automation', 'Other'],
      hasServices: true,
    })

    expect(buildProjectTypeOptions([])).toEqual({
      chips: ['Other'],
      hasServices: false,
    })

    const selected = toggleProjectChip([], 'AI & Automation', [
      'Web Design',
      'AI & Automation',
      'Other',
    ])
    const both = toggleProjectChip(selected, 'Web Design', [
      'Web Design',
      'AI & Automation',
      'Other',
    ])
    expect(both).toEqual(['Web Design', 'AI & Automation'])
    expect(
      resolveProjectTypeString({ ...INITIAL_START_PROJECT_DRAFT, selectedChips: both }, true)
    ).toBe('Web Design, AI & Automation')

    expect(
      resolveProjectTypeString(
        {
          ...INITIAL_START_PROJECT_DRAFT,
          selectedChips: ['Other'],
          customProjectType: 'Custom SaaS',
        },
        false
      )
    ).toBe('Custom SaaS')
  })

  it('validates each step, enforces maxReachedStep, and computes progress scale', () => {
    expect(computeProgressScale(0)).toBeCloseTo(0.2)
    expect(computeProgressScale(2)).toBeCloseTo(0.6)
    expect(computeProgressScale(4)).toBeCloseTo(1)

    expect(getStepState(0, 1, 2)).toBe('completed')
    expect(getStepState(1, 1, 2)).toBe('active')
    expect(getStepState(2, 1, 2)).toBe('completed')
    expect(getStepState(3, 1, 2)).toBe('upcoming')

    // Name step requires >= 2 chars
    const invalidName = advanceStartProjectStep(
      { currentStep: 1, maxReachedStep: 1 },
      { ...INITIAL_START_PROJECT_DRAFT, name: 'A' },
      true
    )
    expect(invalidName.ok).toBe(false)

    // Valid name advances to step 2
    const validName = advanceStartProjectStep(
      { currentStep: 1, maxReachedStep: 1 },
      { ...INITIAL_START_PROJECT_DRAFT, name: 'Ada Lovelace' },
      true
    )
    expect(validName).toEqual({
      ok: true,
      currentStep: 2,
      maxReachedStep: 2,
      readyToSubmit: false,
    })

    // Company step (index 3) is optional
    expect(validateStartProjectStep(3, INITIAL_START_PROJECT_DRAFT, true).valid).toBe(true)

    // Cannot jump forward past maxReachedStep, but can return to earlier steps
    expect(activateStartProjectStep({ currentStep: 2, maxReachedStep: 2 }, 4)).toEqual({
      currentStep: 2,
      maxReachedStep: 2,
    })
    expect(activateStartProjectStep({ currentStep: 2, maxReachedStep: 2 }, 0)).toEqual({
      currentStep: 0,
      maxReachedStep: 2,
    })

    expect(isStartProjectDraftDirty(INITIAL_START_PROJECT_DRAFT)).toBe(false)
    expect(isStartProjectDraftDirty({ ...INITIAL_START_PROJECT_DRAFT, company: 'Acme' })).toBe(true)
  })

  it('validates optional company and multi-chip projectType in shared Zod schema and escapes CSV/emails', () => {
    const withCompany = contactSubmissionSchema.safeParse({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      company: '  Analytical Engines Ltd  ',
      projectType: 'Web Design & Development, AI & Automation',
      message: 'Looking to build a modern digital product platform.',
      formToken: '1700000000.abcdef',
    })
    expect(withCompany.success).toBe(true)
    if (withCompany.success) {
      expect(withCompany.data.company).toBe('Analytical Engines Ltd')
    }

    const emptyCompany = contactSubmissionSchema.safeParse({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      company: '   ',
      message: 'Looking to build a modern digital product platform.',
      formToken: '1700000000.abcdef',
    })
    expect(emptyCompany.success).toBe(true)
    if (emptyCompany.success) {
      expect(emptyCompany.data.company).toBeNull()
    }

    const tooLongCompany = contactSubmissionSchema.safeParse({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      company: 'x'.repeat(121),
      message: 'Looking to build a modern digital product platform.',
      formToken: '1700000000.abcdef',
    })
    expect(tooLongCompany.success).toBe(false)

    const csv = buildLeadsCsv([
      {
        id: 'lead-1',
        name: 'Ada',
        email: 'ada@example.com',
        company: '=CMD("calc")',
        projectType: 'Web Design, AI',
        message: 'Project notes',
        status: 'new',
        createdAt: new Date('2026-12-16T00:00:00.000Z'),
      },
    ])
    expect(csv).toContain('"Company"')
    expect(csv).toContain('"\'=CMD(""calc"")"')

    const adminMail = buildLeadAdminNotificationEmail({
      id: 'lead-1',
      name: 'Ada',
      email: 'ada@example.com',
      company: '<Acme & Co>',
      projectType: 'Web Design',
      message: 'Hello world',
    })
    expect(adminMail.html).toContain('<strong>Company:</strong> &lt;Acme &amp; Co&gt;')
    expect(adminMail.text).toContain('Company: <Acme & Co>')

    const confirmMail = buildLeadConfirmationEmail({
      name: 'Ada',
      projectType: 'Web Design',
      company: '<Acme>',
    })
    expect(confirmMail.html).toContain('(&lt;Acme&gt;)')
    expect(confirmMail.text).toContain('(<Acme>)')
  })

  it('steps through the dialog, validates, submits with chips + company, and confirms discard on dirty scrim click', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ formToken: '1700000000500.fresh' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, leadId: 'lead-xyz' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      )

    const onClose = vi.fn()
    const onDiscard = vi.fn()
    render(<ControlledDialogHarness onClose={onClose} onDiscard={onDiscard} />)

    // Header brand icon, tagline, and progress bar
    expect(document.querySelector('.start-project-logo-img')).toHaveAttribute(
      'src',
      '/brand/generated/icon-64.png'
    )
    expect(
      document.querySelector('.start-project-tagline')?.textContent?.replace(/\s+/g, ' ').trim()
    ).toBe('[ Build. Scale. Grow. ]')
    expect(document.querySelector('.start-project-progress-bar')).toHaveStyle({
      transform: 'scaleX(0.2)',
    })

    // Multi-select chips
    fireEvent.click(screen.getByRole('button', { name: 'Web Design & Development' }))
    fireEvent.click(screen.getByRole('button', { name: 'AI & Automation' }))
    expect(screen.getByRole('button', { name: 'Web Design & Development' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )

    // Scrim click when dirty shows discard confirmation rather than closing immediately
    fireEvent.click(document.querySelector('.start-project-scrim')!)
    expect(screen.getByRole('alertdialog', { name: 'Discard draft' })).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Keep Editing' }))

    // Advance Step 1 -> Step 2 (Name)
    fireEvent.click(screen.getByRole('button', { name: 'NEXT' }))
    expect(document.querySelector('.start-project-progress-bar')).toHaveStyle({
      transform: 'scaleX(0.4)',
    })

    // Empty name triggers validation error
    fireEvent.click(screen.getByRole('button', { name: 'NEXT' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please enter your name (at least 2 characters).'
    )

    const nameInput = screen.getByLabelText("What's your name?")
    fireEvent.change(nameInput, { target: { value: 'Ada Lovelace' } })
    fireEvent.keyDown(nameInput, { key: 'Enter' })

    // Step 3 (Email)
    expect(document.querySelector('.start-project-progress-bar')).toHaveStyle({
      transform: 'scaleX(0.6)',
    })
    const emailInput = screen.getByLabelText('Your email')
    fireEvent.change(emailInput, { target: { value: 'ada@example.com' } })
    fireEvent.keyDown(emailInput, { key: 'Enter' })

    // Step 4 (Company - optional)
    expect(document.querySelector('.start-project-progress-bar')).toHaveStyle({
      transform: 'scaleX(0.8)',
    })
    const companyInput = screen.getByLabelText(/What is your company's name\?/i)
    fireEvent.change(companyInput, { target: { value: 'Babbage Labs' } })
    fireEvent.keyDown(companyInput, { key: 'Enter' })

    // Step 5 (Message -> SEND button)
    expect(document.querySelector('.start-project-progress-bar')).toHaveStyle({
      transform: 'scaleX(1)',
    })
    const sendBtn = screen.getByRole('button', { name: 'SEND' })
    fireEvent.change(screen.getByLabelText('What should we know?'), {
      target: { value: 'Building a collaborative design engineering system.' },
    })
    fireEvent.click(sendBtn)

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Thank you — your enquiry has been saved and our team has been notified.'
      )
    })

    const postCall = fetchSpy.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(postCall).toBeTruthy()
    const payload = JSON.parse(String(postCall?.[1]?.body)) as Record<string, unknown>
    expect(payload).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      company: 'Babbage Labs',
      projectType: 'Web Design & Development, AI & Automation',
      message: 'Building a collaborative design engineering system.',
    })

    expect(screen.getByRole('button', { name: 'CLOSE' })).toBeInTheDocument()
  })

  it('renders Other chip + free-text input when there are no published services', () => {
    render(<ControlledDialogHarness serviceTitles={[]} />)
    expect(screen.getByRole('button', { name: 'Other' })).toBeInTheDocument()
    expect(screen.getByLabelText('Project type')).toBeInTheDocument()
  })
})
