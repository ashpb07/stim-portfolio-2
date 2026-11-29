'use client'

import { useState, type FormEvent } from 'react'
import FadeIn from '@/components/public/FadeIn'

const FIELDS = [
  { label: 'Name', key: 'name', type: 'text', ph: 'Your name', id: 'contact-name' },
  { label: 'Email', key: 'email', type: 'email', ph: 'hello@yourco.com', id: 'contact-email' },
] as const

interface ContactFormState {
  name: string
  email: string
  type: string
  msg: string
}

export default function Contact() {
  const [form, setForm] = useState<ContactFormState>({
    name: '',
    email: '',
    type: '',
    msg: '',
  })
  const [notice, setNotice] = useState<string | null>(null)

  const set =
    (k: keyof ContactFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((p) => ({ ...p, [k]: e.target.value }))
      if (notice) setNotice(null)
    }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!form.name.trim() || !form.email.trim() || !form.msg.trim()) {
      setNotice('Please fill in your name, email address, and message.')
      return
    }
    setNotice(
      'Enquiry delivery is not connected yet (scheduled for Phase 5 once the database and email service are configured).'
    )
  }

  return (
    <section
      id="contact"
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
              color: 'rgba(0,0,0,0.48)',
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
              <div className="contact-row">
                {FIELDS.map(({ label, key, type, ph, id }) => (
                  <div key={key}>
                    <label
                      htmlFor={id}
                      style={{
                        color: 'rgba(255,255,255,0.35)',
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
                    color: 'rgba(255,255,255,0.35)',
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
                  name="type"
                  type="text"
                  placeholder="Web Design, Mobile App, Branding…"
                  value={form.type}
                  onChange={set('type')}
                  className="c-input"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-msg"
                  style={{
                    color: 'rgba(255,255,255,0.35)',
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
                  name="msg"
                  placeholder="Tell us about your project, goals, and timeline…"
                  value={form.msg}
                  onChange={set('msg')}
                  rows={5}
                  className="c-input"
                />
              </div>

              {notice && (
                <p
                  role="status"
                  style={{
                    color: 'rgba(255,255,255,0.75)',
                    fontSize: 13,
                    fontWeight: 400,
                    paddingTop: 4,
                  }}
                >
                  {notice}
                </p>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 8 }}>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ fontSize: 14, padding: '13px 32px' }}
                >
                  Send Message →
                </button>
              </div>
            </form>
          </div>
        </FadeIn>
      </div>
    </section>
  )
}
