'use client'

import { useState, type FormEvent } from 'react'
import Image from 'next/image'
import BracketLabel from '@/components/public/BracketLabel'
import FadeIn from '@/components/public/FadeIn'
import PricingButton from '@/components/public/PricingButton'
import SectionHeading from '@/components/public/SectionHeading'
import { contactSubmissionSchema } from '@/lib/validation/leads'

const FIELDS = [
  { label: 'Name', key: 'name', type: 'text', ph: 'Your name', id: 'contact-name' },
  { label: 'Email', key: 'email', type: 'email', ph: 'hello@yourco.com', id: 'contact-email' },
] as const

interface ContactFormState {
  name: string
  email: string
  projectType: string
  message: string
  website: string
}

interface ContactProps {
  formToken?: string
  contactEmail?: string | null
}

export default function Contact({
  formToken: initialToken = '',
  contactEmail = null,
}: ContactProps) {
  const [form, setForm] = useState<ContactFormState>({
    name: '',
    email: '',
    projectType: '',
    message: '',
    website: '',
  })
  const [formToken, setFormToken] = useState(initialToken)
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const trimmedEmail = typeof contactEmail === 'string' ? contactEmail.trim() : ''

  const set =
    (k: keyof ContactFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((p) => ({ ...p, [k]: e.target.value }))
      if (notice) setNotice(null)
    }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setNotice(null)

    const tokenToUse = formToken || 'pending-token'
    const parsed = contactSubmissionSchema.safeParse({
      ...form,
      formToken: tokenToUse,
    })

    if (!parsed.success) {
      setNotice({
        type: 'err',
        text:
          parsed.error.issues[0]?.message ??
          'Please fill in your name, email address, and message.',
      })
      return
    }

    setSubmitting(true)
    try {
      let activeToken = formToken
      if (!activeToken) {
        const tokRes = await fetch('/api/contact')
        const tokJson = (await tokRes.json()) as { formToken?: string }
        activeToken = tokJson.formToken || ''
        setFormToken(activeToken)
      }

      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: parsed.data.name,
          email: parsed.data.email,
          projectType: parsed.data.projectType,
          message: parsed.data.message,
          website: parsed.data.website,
          formToken: activeToken,
        }),
      })

      const json = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !json.ok) {
        setNotice({
          type: 'err',
          text: json.error || 'Could not submit your enquiry. Please try again.',
        })
        return
      }

      setForm({ name: '', email: '', projectType: '', message: '', website: '' })
      // Refresh form token for any subsequent enquiry
      try {
        const nextTok = await fetch('/api/contact')
        const nextJson = (await nextTok.json()) as { formToken?: string }
        if (nextJson.formToken) setFormToken(nextJson.formToken)
      } catch {
        // Ignore token refresh errors
      }

      setNotice({
        type: 'ok',
        text: 'Thank you — your enquiry has been saved and our team has been notified.',
      })
    } catch {
      setNotice({
        type: 'err',
        text: 'Network error submitting your enquiry. Please try again.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section
      id="contact"
      data-nav-theme="dark"
      aria-labelledby="contact-heading"
      className="contact-section"
    >
      <div className="contact-container">
        <div className="contact-grid">
          <div className="contact-left">
            <FadeIn y={12} delay={0}>
              <SectionHeading
                id="contact-heading"
                title="Contact"
                tone="dark"
                className="contact-heading"
              />
            </FadeIn>

            {trimmedEmail.length > 0 && (
              <FadeIn y={12} delay={0.08}>
                <a
                  href={`mailto:${trimmedEmail}`}
                  className="contact-chip"
                  data-testid="contact-email-chip"
                >
                  <span className="contact-chip-avatar" aria-hidden="true">
                    <Image
                      src="/brand/generated/icon-64.png"
                      alt=""
                      width={28}
                      height={28}
                      unoptimized
                      className="contact-chip-icon"
                    />
                  </span>
                  <span className="contact-chip-text">{trimmedEmail}</span>
                </a>
              </FadeIn>
            )}
          </div>

          <div className="contact-right">
            <FadeIn y={12} delay={0.08}>
              <BracketLabel text="Let's Talk" className="contact-bracket-label" />
              <p className="contact-intro">
                Have a project in mind? Tell us about it and we&apos;ll get back to you within 24
                hours.
              </p>
            </FadeIn>

            <FadeIn y={12} delay={0.16}>
              <form onSubmit={handleSubmit} noValidate className="contact-form">
                {/* Honeypot field hidden from human users */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '-9999px',
                    width: 1,
                    height: 1,
                    overflow: 'hidden',
                  }}
                >
                  <label htmlFor="contact-website">Website</label>
                  <input
                    id="contact-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.website}
                    onChange={set('website')}
                  />
                </div>

                <div className="contact-form-row">
                  {FIELDS.map(({ label, key, type, ph, id }) => (
                    <div key={key} className="contact-field">
                      <label htmlFor={id} className="contact-field-label">
                        {label}
                      </label>
                      <input
                        id={id}
                        name={key}
                        type={type}
                        required
                        placeholder={ph}
                        value={form[key]}
                        onChange={set(key)}
                        className="contact-form-input"
                      />
                    </div>
                  ))}
                </div>

                <div className="contact-field">
                  <label htmlFor="contact-type" className="contact-field-label">
                    Project Type
                  </label>
                  <input
                    id="contact-type"
                    name="projectType"
                    type="text"
                    placeholder="Web Design, Mobile App, Branding…"
                    value={form.projectType}
                    onChange={set('projectType')}
                    className="contact-form-input"
                  />
                </div>

                <div className="contact-field">
                  <label htmlFor="contact-msg" className="contact-field-label">
                    Message
                  </label>
                  <textarea
                    id="contact-msg"
                    name="message"
                    required
                    placeholder="Tell us about your project, goals, and timeline…"
                    value={form.message}
                    onChange={set('message')}
                    rows={4}
                    className="contact-form-input"
                  />
                </div>

                {notice && (
                  <p
                    role={notice.type === 'err' ? 'alert' : 'status'}
                    aria-live="polite"
                    aria-atomic="true"
                    className={
                      notice.type === 'err'
                        ? 'contact-notice contact-notice--err'
                        : 'contact-notice contact-notice--ok'
                    }
                  >
                    {notice.text}
                  </p>
                )}

                <div className="contact-submit-row">
                  <PricingButton
                    as="button"
                    type="submit"
                    disabled={submitting}
                    variant="dark-outline"
                    arrowDirection="diagonal"
                    label={submitting ? 'Sending…' : 'Send Message'}
                  />
                </div>
              </form>
            </FadeIn>
          </div>
        </div>
      </div>
    </section>
  )
}
