'use client'

import { useState, type FormEvent } from 'react'
import FadeIn from '@/components/public/FadeIn'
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
}

export default function Contact({ formToken: initialToken = '' }: ContactProps) {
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
      data-nav-theme="light"
      style={{
        background: 'var(--off-white)',
        padding: 'clamp(60px,8vw,120px) clamp(20px,5vw,52px)',
      }}
    >
      <div style={{ maxWidth: 820, margin: '0 auto' }}>
        <FadeIn>
          <span className="label label-light" style={{ display: 'inline-block', marginBottom: 16 }}>
            Let&apos;s Talk
          </span>
          <h2
            className="display"
            style={{
              color: 'var(--black)',
              fontSize: 'clamp(3.5rem,10vw,120px)',
              textTransform: 'uppercase',
              marginBottom: 'clamp(16px,2.5vw,28px)',
            }}
          >
            Contact
          </h2>
        </FadeIn>

        <FadeIn delay={0.1}>
          <p
            style={{
              fontWeight: 300,
              fontSize: 'clamp(0.9rem,1.3vw,1.05rem)',
              lineHeight: 1.7,
              color: 'rgba(0,0,0,0.62)',
              maxWidth: 480,
              marginBottom: 'clamp(36px,5vw,60px)',
            }}
          >
            Have a project in mind? Tell us about it and we&apos;ll get back to you within 24 hours.
          </p>
        </FadeIn>

        <FadeIn delay={0.15}>
          <div
            style={{
              background: 'var(--black)',
              borderRadius: 'clamp(20px,2.5vw,32px)',
              padding: 'clamp(28px,4vw,52px)',
            }}
          >
            <form
              onSubmit={handleSubmit}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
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

              <div className="contact-row">
                {FIELDS.map(({ label, key, type, ph, id }) => (
                  <div key={key}>
                    <label
                      htmlFor={id}
                      style={{
                        color: 'rgba(255,255,255,0.55)',
                        fontSize: 11,
                        fontWeight: 500,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        display: 'block',
                        marginBottom: 7,
                      }}
                    >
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
                      className="c-input"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label
                  htmlFor="contact-type"
                  style={{
                    color: 'rgba(255,255,255,0.55)',
                    fontSize: 11,
                    fontWeight: 500,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    display: 'block',
                    marginBottom: 7,
                  }}
                >
                  Project Type
                </label>
                <input
                  id="contact-type"
                  name="projectType"
                  type="text"
                  placeholder="Web Design, Mobile App, Branding…"
                  value={form.projectType}
                  onChange={set('projectType')}
                  className="c-input"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-msg"
                  style={{
                    color: 'rgba(255,255,255,0.55)',
                    fontSize: 11,
                    fontWeight: 500,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    display: 'block',
                    marginBottom: 7,
                  }}
                >
                  Message
                </label>
                <textarea
                  id="contact-msg"
                  name="message"
                  required
                  placeholder="Tell us about your project, goals, and timeline…"
                  value={form.message}
                  onChange={set('message')}
                  rows={5}
                  className="c-input"
                />
              </div>

              {notice && (
                <p
                  role={notice.type === 'err' ? 'alert' : 'status'}
                  style={{
                    color: notice.type === 'err' ? '#fca5a5' : '#86efac',
                    fontSize: 13,
                    fontWeight: 400,
                    paddingTop: 4,
                  }}
                >
                  {notice.text}
                </p>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 8 }}>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary"
                  style={{ fontSize: 14, padding: '13px 32px' }}
                >
                  {submitting ? 'Sending…' : 'Send Message →'}
                </button>
              </div>
            </form>
          </div>
        </FadeIn>
      </div>
    </section>
  )
}
