'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import type {
  DecorativeImagesConfig,
  FooterLinkItem,
  MarqueeMediaItem,
  SectionVisibilityConfig,
  SocialLinks,
  ToggleableSectionId,
} from '@/db/schema'
import {
  sendTestEmailAction,
  updateSectionVisibilityAction,
  updateSiteSettingsAction,
} from '@/app/admin/actions/settings'
import type { SenderEmailDiagnostics } from '@/lib/email/resend'
import {
  isSectionVisible,
  TOGGLEABLE_SECTIONS,
  type ToggleableSectionDefinition,
} from '@/lib/sections/visibility'
import type { MediaOption } from './ProjectsAdminClient'

interface SettingsData {
  companyName: string
  tagline: string
  heroEyebrow: string
  heroHeadline: string
  heroSubheadline: string
  processTitle: string
  processSubtitle: string
  productsTitle: string
  productsSubtitle: string
  productsCtaLabel: string
  productsCtaHref: string
  pricingOptionPrimaryLabel: string
  pricingOptionAltLabel: string
  aboutEyebrow: string
  aboutTitle: string
  aboutText: string
  contactEmail: string
  contactWebsite: string
  contactHours: string
  footerTagline: string
  socialLinks: SocialLinks
  footerLinks: FooterLinkItem[]
  marqueeMedia: MarqueeMediaItem[]
  decorativeImages: DecorativeImagesConfig
  sectionVisibility?: SectionVisibilityConfig
  seoTitle: string
  seoDescription: string
  ogImageMediaId: string | null
}

export default function SettingsAdminClient({
  initial,
  mediaOptions,
  emailDiagnostics,
}: {
  initial: SettingsData
  mediaOptions: MediaOption[]
  emailDiagnostics: SenderEmailDiagnostics
}) {
  const router = useRouter()
  const [form, setForm] = useState<SettingsData>(initial)
  const [sectionVisibility, setSectionVisibility] = useState<SectionVisibilityConfig>(
    initial.sectionVisibility ?? {}
  )
  const [sectionBusyId, setSectionBusyId] = useState<ToggleableSectionId | null>(null)
  const [confirmHideSection, setConfirmHideSection] = useState<ToggleableSectionDefinition | null>(
    null
  )
  const [sectionToast, setSectionToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  )
  const [busy, setBusy] = useState(false)
  const [testBusy, setTestBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [testFeedback, setTestFeedback] = useState<{
    type: 'ok' | 'warn' | 'err'
    text: string
    detail?: string | null
  } | null>(null)

  const handleSendTestEmail = async () => {
    setTestBusy(true)
    setTestFeedback(null)
    const res = await sendTestEmailAction()
    setTestBusy(false)
    if (!res.ok) {
      setTestFeedback({ type: 'err', text: res.error })
      return
    }
    if (res.data?.status === 'sent') {
      setTestFeedback({
        type: 'ok',
        text: 'Test email sent to ADMIN_NOTIFICATION_EMAIL.',
      })
    } else {
      setTestFeedback({
        type: 'warn',
        text: 'Test email was not sent',
        detail: res.data?.error || 'Check Resend domain verification and EMAIL_FROM.',
      })
    }
  }

  const applySectionVisibility = async (def: ToggleableSectionDefinition, visible: boolean) => {
    setSectionBusyId(def.id)
    setSectionToast(null)
    const res = await updateSectionVisibilityAction({ sectionId: def.id, visible })
    setSectionBusyId(null)
    if (!res.ok) {
      setSectionToast({ type: 'err', text: res.error })
      return
    }
    if (res.data?.sectionVisibility) {
      setSectionVisibility(res.data.sectionVisibility)
    } else {
      setSectionVisibility((prev) => ({ ...prev, [def.id]: visible }))
    }
    setConfirmHideSection(null)
    setSectionToast({
      type: 'ok',
      text: `${def.label} is now ${visible ? 'visible' : 'hidden'} on the website.`,
    })
    router.refresh()
  }

  const handleSectionSwitchClick = (def: ToggleableSectionDefinition) => {
    const currentlyVisible = isSectionVisible(sectionVisibility, def.id)
    if (currentlyVisible) {
      setConfirmHideSection(def)
    } else {
      void applySectionVisibility(def, true)
    }
  }

  const imageOptions = mediaOptions.filter((m) => m.resourceType === 'image')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setFeedback(null)
    const res = await updateSiteSettingsAction(form)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setFeedback({ type: 'ok', text: 'Site settings saved and public cache revalidated.' })
    router.refresh()
  }

  const updateDecorative = (key: 'moon' | 'p59' | 'lego' | 'grp', mediaId: string | null) => {
    const current = form.decorativeImages[key] ?? { fallbackUrl: '', alt: '' }
    setForm({
      ...form,
      decorativeImages: {
        ...form.decorativeImages,
        [key]: { ...current, mediaId },
      },
    })
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 24, maxWidth: 920 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h1 className="display" style={{ fontSize: '2rem', marginBottom: 4 }}>
            Site Settings
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 14 }}>
            Company copy, contact details, social links, SEO defaults, marquee tiles, and decorative
            imagery.
          </p>
        </div>
        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? 'Saving…' : 'Save Settings'}
        </button>
      </div>

      {emailDiagnostics.isUnverifiedOrFreeMail && (
        <div
          role="alert"
          data-testid="email-domain-warning"
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            background: 'rgba(245,158,11,0.12)',
            border: '1px solid rgba(245,158,11,0.35)',
            color: '#fcd34d',
            fontSize: 13,
            lineHeight: 1.6,
          }}
        >
          <strong>Email only reaches your own address until a domain is verified in Resend</strong>
          {emailDiagnostics.emailFromDomain ? (
            <div style={{ marginTop: 4, fontSize: 12, opacity: 0.92 }}>
              Current sender domain: <code>{emailDiagnostics.emailFromDomain}</code>
            </div>
          ) : null}
        </div>
      )}

      {feedback && (
        <p
          role={feedback.type === 'err' ? 'alert' : 'status'}
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            fontSize: 13,
            background: feedback.type === 'err' ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)',
            color: feedback.type === 'err' ? '#fca5a5' : '#86efac',
          }}
        >
          {feedback.text}
        </p>
      )}

      {/* Sections Visibility */}
      <section
        id="sections"
        data-testid="sections-visibility-card"
        className="glass-dark"
        style={{ borderRadius: 16, padding: 22, display: 'grid', gap: 14 }}
      >
        <div>
          <h2 className="display" style={{ fontSize: '1.3rem', marginBottom: 4 }}>
            Sections
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 13 }}>
            Control which public sections and routes are visible on the website.
          </p>
        </div>

        {sectionToast && (
          <p
            role={sectionToast.type === 'err' ? 'alert' : 'status'}
            data-testid="section-visibility-toast"
            style={{
              padding: '10px 14px',
              borderRadius: 10,
              fontSize: 13,
              background:
                sectionToast.type === 'err' ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)',
              color: sectionToast.type === 'err' ? '#fca5a5' : '#86efac',
            }}
          >
            {sectionToast.text}
          </p>
        )}

        <div style={{ display: 'grid', gap: 12 }}>
          {TOGGLEABLE_SECTIONS.map((def) => {
            const visible = isSectionVisible(sectionVisibility, def.id)
            const isBusy = sectionBusyId === def.id
            return (
              <div
                key={def.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 16,
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: '#fff', marginBottom: 4 }}>
                    {def.label}
                  </div>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.62)', lineHeight: 1.55 }}>
                    {def.description}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 500,
                      color: visible ? '#86efac' : '#fcd34d',
                    }}
                  >
                    {visible ? 'On' : 'Off'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={visible}
                    aria-label={def.label}
                    data-testid={`section-switch-${def.id}`}
                    disabled={isBusy}
                    onClick={() => handleSectionSwitchClick(def)}
                    style={{
                      position: 'relative',
                      width: 46,
                      height: 26,
                      borderRadius: 999,
                      border: '1px solid rgba(255,255,255,0.2)',
                      background: visible ? 'var(--accent)' : 'rgba(255,255,255,0.14)',
                      cursor: isBusy ? 'not-allowed' : 'pointer',
                      opacity: isBusy ? 0.6 : 1,
                      transition: 'background 0.2s ease',
                      padding: 0,
                      flexShrink: 0,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: 2,
                        left: visible ? 22 : 2,
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        background: '#ffffff',
                        transition: 'left 0.2s ease',
                      }}
                    />
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {confirmHideSection && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Confirm hiding ${confirmHideSection.label}`}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.75)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              zIndex: 100,
            }}
          >
            <div
              className="glass-dark"
              style={{ maxWidth: 440, width: '100%', borderRadius: 20, padding: 24 }}
            >
              <h3 className="display" style={{ fontSize: '1.25rem', marginBottom: 10 }}>
                Hide {confirmHideSection.label}?
              </h3>
              <p
                style={{
                  color: 'rgba(255,255,255,0.72)',
                  fontSize: 14,
                  lineHeight: 1.6,
                  marginBottom: 18,
                }}
              >
                {confirmHideSection.description}
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setConfirmHideSection(null)}
                  className="btn-secondary"
                  style={{ padding: '8px 14px', fontSize: 13 }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="confirm-hide-section-btn"
                  disabled={sectionBusyId === confirmHideSection.id}
                  onClick={() => void applySectionVisibility(confirmHideSection, false)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 999,
                    border: 'none',
                    background: '#dc2626',
                    color: '#fff',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  {sectionBusyId === confirmHideSection.id ? 'Updating…' : 'Turn Off'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Company & Hero */}
      <section
        className="glass-dark"
        style={{ borderRadius: 16, padding: 22, display: 'grid', gap: 14 }}
      >
        <h2 className="display" style={{ fontSize: '1.3rem' }}>
          Company &amp; Hero
        </h2>
        <div className="contact-row">
          <div>
            <label htmlFor="set-co" className="label" style={{ display: 'block', marginBottom: 6 }}>
              Company Name
            </label>
            <input
              id="set-co"
              required
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="c-input"
            />
          </div>
          <div>
            <label
              htmlFor="set-tag"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Tagline
            </label>
            <input
              id="set-tag"
              required
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="c-input"
            />
          </div>
        </div>
        <div>
          <label htmlFor="set-he" className="label" style={{ display: 'block', marginBottom: 6 }}>
            Hero Eyebrow
          </label>
          <input
            id="set-he"
            required
            value={form.heroEyebrow}
            onChange={(e) => setForm({ ...form, heroEyebrow: e.target.value })}
            className="c-input"
          />
        </div>
        <div>
          <label htmlFor="set-hh" className="label" style={{ display: 'block', marginBottom: 6 }}>
            Hero Headline (newline for line break)
          </label>
          <textarea
            id="set-hh"
            required
            rows={2}
            value={form.heroHeadline}
            onChange={(e) => setForm({ ...form, heroHeadline: e.target.value })}
            className="c-input"
          />
        </div>
        <div>
          <label htmlFor="set-hs" className="label" style={{ display: 'block', marginBottom: 6 }}>
            Hero Subheadline
          </label>
          <textarea
            id="set-hs"
            required
            rows={3}
            value={form.heroSubheadline}
            onChange={(e) => setForm({ ...form, heroSubheadline: e.target.value })}
            className="c-input"
          />
        </div>
      </section>

      {/* Project Timeline Section */}
      <section
        className="glass-dark"
        style={{ borderRadius: 16, padding: 22, display: 'grid', gap: 14 }}
      >
        <h2 className="display" style={{ fontSize: '1.3rem' }}>
          Project Timeline Section
        </h2>
        <div className="contact-row">
          <div>
            <label htmlFor="set-pt" className="label" style={{ display: 'block', marginBottom: 6 }}>
              Section Heading
            </label>
            <input
              id="set-pt"
              required
              minLength={2}
              maxLength={100}
              value={form.processTitle}
              onChange={(e) => setForm({ ...form, processTitle: e.target.value })}
              className="c-input"
            />
          </div>
          <div>
            <label htmlFor="set-ps" className="label" style={{ display: 'block', marginBottom: 6 }}>
              Optional Subtitle (one line)
            </label>
            <input
              id="set-ps"
              maxLength={200}
              placeholder="From kickoff to launch in structured sprints."
              value={form.processSubtitle}
              onChange={(e) => setForm({ ...form, processSubtitle: e.target.value })}
              className="c-input"
            />
          </div>
        </div>
      </section>

      {/* Pricing Billing Toggle Labels */}
      <section
        className="glass-dark"
        style={{ borderRadius: 16, padding: 22, display: 'grid', gap: 14 }}
      >
        <h2 className="display" style={{ fontSize: '1.3rem' }}>
          Pricing Toggle Options
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>
          Leave empty to hide the toggle. Shown only when both labels are set and at least one
          published plan has an alternate price.
        </p>
        <div className="contact-row">
          <div>
            <label
              htmlFor="set-pr-opt1"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Primary Option Label
            </label>
            <input
              id="set-pr-opt1"
              maxLength={40}
              placeholder="Monthly"
              value={form.pricingOptionPrimaryLabel}
              onChange={(e) => setForm({ ...form, pricingOptionPrimaryLabel: e.target.value })}
              className="c-input"
            />
          </div>
          <div>
            <label
              htmlFor="set-pr-opt2"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Alternate Option Label
            </label>
            <input
              id="set-pr-opt2"
              maxLength={40}
              placeholder="Yearly"
              value={form.pricingOptionAltLabel}
              onChange={(e) => setForm({ ...form, pricingOptionAltLabel: e.target.value })}
              className="c-input"
            />
          </div>
        </div>
      </section>

      {/* Products Collage Section */}
      <section
        className="glass-dark"
        style={{ borderRadius: 16, padding: 22, display: 'grid', gap: 14 }}
      >
        <h2 className="display" style={{ fontSize: '1.3rem' }}>
          Products Collage Section (#products)
        </h2>
        <div className="contact-row">
          <div>
            <label
              htmlFor="set-pr-t"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Heading
            </label>
            <input
              id="set-pr-t"
              required
              minLength={1}
              maxLength={80}
              value={form.productsTitle}
              onChange={(e) => setForm({ ...form, productsTitle: e.target.value })}
              className="c-input"
            />
          </div>
          <div>
            <label
              htmlFor="set-pr-s"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Optional Subtitle
            </label>
            <input
              id="set-pr-s"
              maxLength={200}
              placeholder="Leave blank to hide subtitle."
              value={form.productsSubtitle}
              onChange={(e) => setForm({ ...form, productsSubtitle: e.target.value })}
              className="c-input"
            />
          </div>
        </div>
        <div className="contact-row">
          <div>
            <label
              htmlFor="set-pr-cl"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Button Label
            </label>
            <input
              id="set-pr-cl"
              required
              minLength={1}
              maxLength={40}
              value={form.productsCtaLabel}
              onChange={(e) => setForm({ ...form, productsCtaLabel: e.target.value })}
              className="c-input"
            />
          </div>
          <div>
            <label
              htmlFor="set-pr-ch"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Button Link (#section, /path, or https://...)
            </label>
            <input
              id="set-pr-ch"
              required
              maxLength={300}
              value={form.productsCtaHref}
              onChange={(e) => setForm({ ...form, productsCtaHref: e.target.value })}
              className="c-input"
            />
          </div>
        </div>
      </section>

      {/* About */}
      <section
        className="glass-dark"
        style={{ borderRadius: 16, padding: 22, display: 'grid', gap: 14 }}
      >
        <h2 className="display" style={{ fontSize: '1.3rem' }}>
          About Section &amp; Decorative 3D Assets
        </h2>
        <div className="contact-row">
          <div>
            <label htmlFor="set-ae" className="label" style={{ display: 'block', marginBottom: 6 }}>
              About Eyebrow
            </label>
            <input
              id="set-ae"
              required
              value={form.aboutEyebrow}
              onChange={(e) => setForm({ ...form, aboutEyebrow: e.target.value })}
              className="c-input"
            />
          </div>
          <div>
            <label htmlFor="set-at" className="label" style={{ display: 'block', marginBottom: 6 }}>
              About Title
            </label>
            <input
              id="set-at"
              required
              value={form.aboutTitle}
              onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })}
              className="c-input"
            />
          </div>
        </div>
        <div>
          <label htmlFor="set-ax" className="label" style={{ display: 'block', marginBottom: 6 }}>
            About Text
          </label>
          <textarea
            id="set-ax"
            required
            rows={4}
            value={form.aboutText}
            onChange={(e) => setForm({ ...form, aboutText: e.target.value })}
            className="c-input"
          />
        </div>
        <div className="contact-row">
          {(['moon', 'p59', 'lego', 'grp'] as const).map((key) => (
            <div key={key}>
              <label
                htmlFor={`dec-${key}`}
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Decorative Image ({key})
              </label>
              <select
                id={`dec-${key}`}
                value={form.decorativeImages[key]?.mediaId ?? ''}
                onChange={(e) => updateDecorative(key, e.target.value || null)}
                className="c-input"
              >
                <option value="" style={{ color: '#000' }}>
                  Keep default asset
                </option>
                {imageOptions.map((m) => (
                  <option key={m.id} value={m.id} style={{ color: '#000' }}>
                    {m.publicId}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </section>

      {/* Contact, Socials & Footer */}
      <section
        className="glass-dark"
        style={{ borderRadius: 16, padding: 22, display: 'grid', gap: 14 }}
      >
        <h2 className="display" style={{ fontSize: '1.3rem' }}>
          Contact, Socials &amp; Footer
        </h2>
        <div className="contact-row">
          <div>
            <label htmlFor="set-em" className="label" style={{ display: 'block', marginBottom: 6 }}>
              Contact Email
            </label>
            <input
              id="set-em"
              type="email"
              required
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="c-input"
            />
          </div>
          <div>
            <label
              htmlFor="set-web"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Website Label
            </label>
            <input
              id="set-web"
              required
              value={form.contactWebsite}
              onChange={(e) => setForm({ ...form, contactWebsite: e.target.value })}
              className="c-input"
            />
          </div>
        </div>
        <div className="contact-row">
          <div>
            <label
              htmlFor="set-hrs"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Office Hours
            </label>
            <input
              id="set-hrs"
              required
              value={form.contactHours}
              onChange={(e) => setForm({ ...form, contactHours: e.target.value })}
              className="c-input"
            />
          </div>
          <div>
            <label htmlFor="set-ft" className="label" style={{ display: 'block', marginBottom: 6 }}>
              Footer Tagline
            </label>
            <input
              id="set-ft"
              required
              value={form.footerTagline}
              onChange={(e) => setForm({ ...form, footerTagline: e.target.value })}
              className="c-input"
            />
          </div>
        </div>

        <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.52)' }}>
          Empty social links are automatically hidden from the public footer.
        </p>
        <div className="contact-row">
          {(['x', 'linkedin', 'behance', 'github'] as const).map((k) => (
            <div key={k}>
              <label
                htmlFor={`soc-${k}`}
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                {k} URL
              </label>
              <input
                id={`soc-${k}`}
                value={form.socialLinks[k] ?? ''}
                placeholder="https://..."
                onChange={(e) =>
                  setForm({
                    ...form,
                    socialLinks: { ...form.socialLinks, [k]: e.target.value },
                  })
                }
                className="c-input"
              />
            </div>
          ))}
        </div>

        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <span className="label">Footer Legal / Utility Links</span>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  footerLinks: [...form.footerLinks, { label: '', href: '/' }],
                })
              }
              className="btn-secondary"
              style={{ padding: '5px 12px', fontSize: 12 }}
            >
              + Add Link
            </button>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {form.footerLinks.map((link, idx) => (
              <div
                key={idx}
                style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8 }}
              >
                <input
                  aria-label={`Footer link ${idx + 1} label`}
                  value={link.label}
                  placeholder="Label"
                  onChange={(e) =>
                    setForm({
                      ...form,
                      footerLinks: form.footerLinks.map((l, i) =>
                        i === idx ? { ...l, label: e.target.value } : l
                      ),
                    })
                  }
                  className="c-input"
                />
                <input
                  aria-label={`Footer link ${idx + 1} href`}
                  value={link.href}
                  placeholder="/privacy"
                  onChange={(e) =>
                    setForm({
                      ...form,
                      footerLinks: form.footerLinks.map((l, i) =>
                        i === idx ? { ...l, href: e.target.value } : l
                      ),
                    })
                  }
                  className="c-input"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      footerLinks: form.footerLinks.filter((_, i) => i !== idx),
                    })
                  }
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: '1px solid rgba(239,68,68,0.4)',
                    background: 'transparent',
                    color: '#fca5a5',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Marquee Media */}
      <section
        className="glass-dark"
        style={{ borderRadius: 16, padding: 22, display: 'grid', gap: 12 }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            <h2 className="display" style={{ fontSize: '1.3rem' }}>
              Marquee Showcase Media
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: 13 }}>
              Choose images or videos from your Cloudinary Media Library, set their row, order, and
              alt text. Leave empty to hide the &ldquo;Our Work in Motion&rdquo; section.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {form.marqueeMedia.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    marqueeMedia: [],
                  })
                }
                className="btn-secondary"
                style={{
                  padding: '6px 12px',
                  fontSize: 12,
                  borderColor: 'rgba(239,68,68,0.4)',
                  color: '#fca5a5',
                }}
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  marqueeMedia: [
                    ...form.marqueeMedia,
                    { id: `custom-${Date.now()}`, row: 1, mediaId: null, fallbackUrl: '', alt: '' },
                  ],
                })
              }
              className="btn-secondary"
              style={{ padding: '6px 12px', fontSize: 12 }}
            >
              + Add Tile
            </button>
          </div>
        </div>

        <div
          style={{ display: 'grid', gap: 10, maxHeight: 420, overflowY: 'auto', paddingRight: 4 }}
        >
          {form.marqueeMedia.length === 0 ? (
            <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: 13, margin: 0 }}>
              No marquee tiles configured. The &ldquo;Our Work in Motion&rdquo; section is hidden on
              the home page until you add Media Library items.
            </p>
          ) : (
            form.marqueeMedia.map((item, idx) => {
              const isLegacyExternal =
                !item.mediaId && Boolean(item.fallbackUrl?.includes('motionsites.ai'))
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '85px 1.2fr 1fr auto auto auto',
                    gap: 8,
                    alignItems: 'center',
                  }}
                >
                  <select
                    aria-label={`Marquee tile ${idx + 1} row`}
                    value={item.row}
                    onChange={(e) => {
                      const row = Number(e.target.value) === 2 ? (2 as const) : (1 as const)
                      setForm({
                        ...form,
                        marqueeMedia: form.marqueeMedia.map((m, i) =>
                          i === idx ? { ...m, row } : m
                        ),
                      })
                    }}
                    className="c-input"
                  >
                    <option value={1} style={{ color: '#000' }}>
                      Row 1
                    </option>
                    <option value={2} style={{ color: '#000' }}>
                      Row 2
                    </option>
                  </select>

                  <div style={{ display: 'grid', gap: 4 }}>
                    <select
                      aria-label={`Marquee tile ${idx + 1} library media`}
                      value={item.mediaId ?? ''}
                      onChange={(e) => {
                        const mediaId = e.target.value || null
                        setForm({
                          ...form,
                          marqueeMedia: form.marqueeMedia.map((m, i) =>
                            i === idx
                              ? { ...m, mediaId, fallbackUrl: mediaId ? null : m.fallbackUrl }
                              : m
                          ),
                        })
                      }}
                      className="c-input"
                    >
                      <option value="" style={{ color: '#000' }}>
                        -- Select Media Library asset --
                      </option>
                      {mediaOptions
                        .filter((m) => m.resourceType !== 'raw')
                        .map((m) => (
                          <option key={m.id} value={m.id} style={{ color: '#000' }}>
                            {m.publicId} ({m.resourceType})
                          </option>
                        ))}
                    </select>
                    {isLegacyExternal && (
                      <span style={{ fontSize: 11, color: '#fbbf24' }}>
                        Legacy third-party URL disabled — select a Media Library asset or remove.
                      </span>
                    )}
                  </div>

                  <input
                    aria-label={`Marquee tile ${idx + 1} alt text`}
                    value={item.alt ?? ''}
                    placeholder="Alt text (describe the work)"
                    onChange={(e) =>
                      setForm({
                        ...form,
                        marqueeMedia: form.marqueeMedia.map((m, i) =>
                          i === idx ? { ...m, alt: e.target.value } : m
                        ),
                      })
                    }
                    className="c-input"
                  />

                  <button
                    type="button"
                    aria-label={`Move marquee tile ${idx + 1} up`}
                    disabled={idx === 0}
                    onClick={() => {
                      if (idx === 0) return
                      const next = [...form.marqueeMedia]
                      const prev = next[idx - 1]!
                      next[idx - 1] = next[idx]!
                      next[idx] = prev
                      setForm({ ...form, marqueeMedia: next })
                    }}
                    className="btn-secondary"
                    style={{
                      padding: '6px 9px',
                      fontSize: 12,
                      opacity: idx === 0 ? 0.35 : 1,
                    }}
                  >
                    ↑
                  </button>

                  <button
                    type="button"
                    aria-label={`Move marquee tile ${idx + 1} down`}
                    disabled={idx === form.marqueeMedia.length - 1}
                    onClick={() => {
                      if (idx >= form.marqueeMedia.length - 1) return
                      const next = [...form.marqueeMedia]
                      const after = next[idx + 1]!
                      next[idx + 1] = next[idx]!
                      next[idx] = after
                      setForm({ ...form, marqueeMedia: next })
                    }}
                    className="btn-secondary"
                    style={{
                      padding: '6px 9px',
                      fontSize: 12,
                      opacity: idx === form.marqueeMedia.length - 1 ? 0.35 : 1,
                    }}
                  >
                    ↓
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        marqueeMedia: form.marqueeMedia.filter((_, i) => i !== idx),
                      })
                    }
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(239,68,68,0.4)',
                      background: 'transparent',
                      color: '#fca5a5',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    Remove
                  </button>
                </div>
              )
            })
          )}
        </div>
      </section>

      {/* SEO */}
      <section
        className="glass-dark"
        style={{ borderRadius: 16, padding: 22, display: 'grid', gap: 14 }}
      >
        <h2 className="display" style={{ fontSize: '1.3rem' }}>
          SEO Defaults
        </h2>
        <div>
          <label htmlFor="set-st" className="label" style={{ display: 'block', marginBottom: 6 }}>
            SEO Title
          </label>
          <input
            id="set-st"
            required
            value={form.seoTitle}
            onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
            className="c-input"
          />
        </div>
        <div>
          <label htmlFor="set-sd" className="label" style={{ display: 'block', marginBottom: 6 }}>
            SEO Description
          </label>
          <textarea
            id="set-sd"
            required
            rows={2}
            value={form.seoDescription}
            onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
            className="c-input"
          />
        </div>
        <div>
          <label htmlFor="set-og" className="label" style={{ display: 'block', marginBottom: 6 }}>
            Open Graph Image
          </label>
          <select
            id="set-og"
            value={form.ogImageMediaId ?? ''}
            onChange={(e) => setForm({ ...form, ogImageMediaId: e.target.value || null })}
            className="c-input"
          >
            <option value="" style={{ color: '#000' }}>
              -- None --
            </option>
            {imageOptions.map((m) => (
              <option key={m.id} value={m.id} style={{ color: '#000' }}>
                {m.publicId}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div>
        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? 'Saving…' : 'Save Settings'}
        </button>
      </div>

      {/* Transactional Email Diagnostics */}
      <section
        className="glass-dark"
        style={{ borderRadius: 16, padding: 20, display: 'grid', gap: 12 }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <h2 className="display" style={{ fontSize: '1.25rem', marginBottom: 4 }}>
              Transactional Email Diagnostics
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>
              Sender domain: <code>{emailDiagnostics.emailFromDomain ?? 'not set'}</code> · Sends a
              rate-limited test email to <code>ADMIN_NOTIFICATION_EMAIL</code> only.
            </p>
          </div>
          <button
            type="button"
            disabled={testBusy}
            onClick={handleSendTestEmail}
            className="btn-secondary"
          >
            {testBusy ? 'Sending…' : 'Send test email'}
          </button>
        </div>

        {testFeedback && (
          <div
            role={testFeedback.type === 'ok' ? 'status' : 'alert'}
            style={{
              padding: '10px 14px',
              borderRadius: 10,
              fontSize: 13,
              lineHeight: 1.5,
              background:
                testFeedback.type === 'err'
                  ? 'rgba(239,68,68,0.12)'
                  : testFeedback.type === 'warn'
                    ? 'rgba(245,158,11,0.12)'
                    : 'rgba(34,197,94,0.12)',
              border:
                testFeedback.type === 'warn'
                  ? '1px solid rgba(245,158,11,0.35)'
                  : '1px solid transparent',
              color:
                testFeedback.type === 'err'
                  ? '#fca5a5'
                  : testFeedback.type === 'warn'
                    ? '#fcd34d'
                    : '#86efac',
            }}
          >
            <strong>{testFeedback.text}</strong>
            {testFeedback.detail && (
              <div style={{ marginTop: 4, fontSize: 12, opacity: 0.92 }}>{testFeedback.detail}</div>
            )}
          </div>
        )}
      </section>
    </form>
  )
}
