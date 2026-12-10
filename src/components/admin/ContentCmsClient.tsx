'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ContentStatus } from '@/db/schema'
import {
  deleteHeroStatAction,
  deletePricingPlanAction,
  deleteServiceAction,
  deleteTeamMemberAction,
  deleteTestimonialAction,
  reorderContentAction,
  saveHeroStatAction,
  savePricingPlanAction,
  saveServiceAction,
  saveTeamMemberAction,
  saveTestimonialAction,
  setContentStatusAction,
  type ContentEntityKind,
} from '@/app/admin/actions/content'
import type { MediaOption } from './ProjectsAdminClient'

export type CmsTab = 'services' | 'pricing' | 'team' | 'testimonials' | 'stats'

export interface ServicePreviewMediaInput {
  mediaId: string
  altText: string
}

export interface ServiceRow {
  id: string
  slug: string
  numberLabel: string
  name: string
  description: string
  tags: string[]
  previewMedia: ServicePreviewMediaInput[]
  status: ContentStatus
}

export interface PricingRow {
  id: string
  slug: string
  name: string
  price: string
  billingPeriod: string
  captionText: string | null
  priceAmount: number | null
  altPriceText: string | null
  altPeriodText: string | null
  altCaptionText: string | null
  altPriceAmount: number | null
  description: string
  featured: boolean
  ctaLabel: string
  status: ContentStatus
  features: string[]
}

export interface TeamRow {
  id: string
  slug: string
  name: string
  role: string
  icon: string
  bio: string
  avatarMediaId: string | null
  status: ContentStatus
}

export interface TestimonialRow {
  id: string
  slug: string
  authorName: string
  authorRole: string
  company: string
  quote: string
  avatarMediaId: string | null
  status: ContentStatus
}

export interface HeroStatRow {
  id: string
  slug: string
  value: string
  label: string
  status: ContentStatus
}

interface ContentCmsClientProps {
  initialTab: CmsTab
  services: ServiceRow[]
  pricing: PricingRow[]
  team: TeamRow[]
  testimonials: TestimonialRow[]
  stats: HeroStatRow[]
  mediaOptions: MediaOption[]
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function RowActions({
  kind,
  id,
  title,
  status,
  index,
  total,
  busy,
  onEdit,
  onToggleStatus,
  onReorder,
  onDelete,
}: {
  kind: ContentEntityKind
  id: string
  title: string
  status: ContentStatus
  index: number
  total: number
  busy: boolean
  onEdit: () => void
  onToggleStatus: (kind: ContentEntityKind, id: string, next: ContentStatus) => void
  onReorder: (kind: ContentEntityKind, id: string, dir: 'up' | 'down') => void
  onDelete: () => void
}) {
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <button
        type="button"
        disabled={busy || index === 0}
        onClick={() => onReorder(kind, id, 'up')}
        className="btn-secondary"
        style={{ padding: '6px 10px', fontSize: 12 }}
        aria-label={`Move ${title} up`}
      >
        ↑
      </button>
      <button
        type="button"
        disabled={busy || index === total - 1}
        onClick={() => onReorder(kind, id, 'down')}
        className="btn-secondary"
        style={{ padding: '6px 10px', fontSize: 12 }}
        aria-label={`Move ${title} down`}
      >
        ↓
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onToggleStatus(kind, id, status === 'published' ? 'draft' : 'published')}
        className="btn-secondary"
        style={{ padding: '6px 12px', fontSize: 12 }}
      >
        {status === 'published' ? 'Unpublish' : 'Publish'}
      </button>
      <button
        type="button"
        onClick={onEdit}
        className="btn-primary"
        style={{ padding: '6px 14px', fontSize: 12 }}
      >
        Edit
      </button>
      <button
        type="button"
        onClick={onDelete}
        style={{
          padding: '6px 12px',
          borderRadius: 999,
          border: '1px solid rgba(239,68,68,0.4)',
          background: 'transparent',
          color: '#fca5a5',
          fontSize: 12,
          cursor: 'pointer',
        }}
      >
        Delete
      </button>
    </div>
  )
}

function StatusBadge({ status }: { status: ContentStatus }) {
  return (
    <span
      style={{
        fontSize: 11,
        padding: '2px 8px',
        borderRadius: 999,
        textTransform: 'uppercase',
        background: status === 'published' ? 'rgba(34,197,94,0.16)' : 'rgba(245,158,11,0.16)',
        color: status === 'published' ? '#86efac' : '#fcd34d',
      }}
    >
      {status}
    </span>
  )
}

export default function ContentCmsClient({
  initialTab,
  services,
  pricing,
  team,
  testimonials,
  stats,
  mediaOptions,
}: ContentCmsClientProps) {
  const router = useRouter()
  const [tab, setTab] = useState<CmsTab>(initialTab)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: ContentEntityKind
    id: string
    label: string
  } | null>(null)

  // Form states per entity
  const [srvForm, setSrvForm] = useState<ServiceRow | null>(null)
  const [tagDraft, setTagDraft] = useState('')
  const [tagError, setTagError] = useState<string | null>(null)
  const [priceForm, setPriceForm] = useState<(PricingRow & { featuresText: string }) | null>(null)
  const [teamForm, setTeamForm] = useState<TeamRow | null>(null)
  const [testForm, setTestForm] = useState<TestimonialRow | null>(null)
  const [statForm, setStatForm] = useState<HeroStatRow | null>(null)

  const imageMediaOptions = mediaOptions.filter((m) => m.resourceType === 'image')
  const mediaById = new Map(mediaOptions.map((m) => [m.id, m]))

  const addServiceTags = (raw: string) => {
    if (!srvForm) return
    const candidates = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (candidates.length === 0) {
      setTagError('Enter a tag (1–40 plain-text characters).')
      return
    }

    const next = [...srvForm.tags]
    const seen = new Set(next.map((t) => t.toLowerCase()))

    for (const candidate of candidates) {
      if (candidate.length > 40) {
        setTagError(`Tag "${candidate}" exceeds 40 characters.`)
        return
      }
      if (/[<>]/.test(candidate) || /[\u0000-\u001f\u007f]/.test(candidate)) {
        setTagError('Tags must be plain text without HTML brackets.')
        return
      }
      if (seen.has(candidate.toLowerCase())) {
        setTagError(`Duplicate tag "${candidate}" is not allowed.`)
        return
      }
      if (next.length >= 8) {
        setTagError('Maximum 8 tags per service.')
        return
      }
      seen.add(candidate.toLowerCase())
      next.push(candidate)
    }

    setSrvForm({ ...srvForm, tags: next })
    setTagDraft('')
    setTagError(null)
  }

  const moveServicePreview = (idx: number, dir: -1 | 1) => {
    if (!srvForm) return
    const target = idx + dir
    if (target < 0 || target >= srvForm.previewMedia.length) return
    const next = [...srvForm.previewMedia]
    const current = next[idx]!
    next[idx] = next[target]!
    next[target] = current
    setSrvForm({ ...srvForm, previewMedia: next })
  }

  const handleToggleStatus = async (kind: ContentEntityKind, id: string, next: ContentStatus) => {
    setBusy(true)
    setFeedback(null)
    const res = await setContentStatusAction(kind, id, next)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setFeedback({ type: 'ok', text: `Updated status to ${next}.` })
    router.refresh()
  }

  const handleReorder = async (kind: ContentEntityKind, id: string, dir: 'up' | 'down') => {
    setBusy(true)
    const res = await reorderContentAction(kind, id, dir)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    router.refresh()
  }

  const executeDelete = async () => {
    if (!confirmDelete) return
    setBusy(true)
    let res: { ok: boolean; error?: string }
    if (confirmDelete.kind === 'service') res = await deleteServiceAction(confirmDelete.id)
    else if (confirmDelete.kind === 'pricing_plan')
      res = await deletePricingPlanAction(confirmDelete.id)
    else if (confirmDelete.kind === 'team_member')
      res = await deleteTeamMemberAction(confirmDelete.id)
    else if (confirmDelete.kind === 'testimonial')
      res = await deleteTestimonialAction(confirmDelete.id)
    else res = await deleteHeroStatAction(confirmDelete.id)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Delete failed.' })
      return
    }
    setConfirmDelete(null)
    setFeedback({ type: 'ok', text: 'Deleted item.' })
    router.refresh()
  }

  const submitService = async (e: FormEvent) => {
    e.preventDefault()
    if (!srvForm) return
    setBusy(true)
    setFeedback(null)
    const res = await saveServiceAction({
      id: srvForm.id || undefined,
      slug: srvForm.slug,
      numberLabel: srvForm.numberLabel,
      name: srvForm.name,
      description: srvForm.description,
      tags: srvForm.tags,
      previewMedia: srvForm.previewMedia.filter((item) => Boolean(item.mediaId)),
      status: srvForm.status,
    })
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setSrvForm(null)
    setTagDraft('')
    setTagError(null)
    setFeedback({ type: 'ok', text: 'Service saved.' })
    router.refresh()
  }

  const submitPricing = async (e: FormEvent) => {
    e.preventDefault()
    if (!priceForm) return
    setBusy(true)
    const res = await savePricingPlanAction({
      id: priceForm.id || undefined,
      slug: priceForm.slug,
      name: priceForm.name,
      price: priceForm.price,
      billingPeriod: priceForm.billingPeriod,
      captionText: priceForm.captionText,
      priceAmount: priceForm.priceAmount,
      altPriceText: priceForm.altPriceText,
      altPeriodText: priceForm.altPeriodText,
      altCaptionText: priceForm.altCaptionText,
      altPriceAmount: priceForm.altPriceAmount,
      description: priceForm.description,
      featured: priceForm.featured,
      ctaLabel: priceForm.ctaLabel,
      status: priceForm.status,
      features: priceForm.featuresText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    })
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setPriceForm(null)
    setFeedback({ type: 'ok', text: 'Pricing plan saved.' })
    router.refresh()
  }

  const submitTeam = async (e: FormEvent) => {
    e.preventDefault()
    if (!teamForm) return
    setBusy(true)
    const res = await saveTeamMemberAction({
      ...teamForm,
      id: teamForm.id || undefined,
      avatarMediaId: teamForm.avatarMediaId || null,
    })
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setTeamForm(null)
    setFeedback({ type: 'ok', text: 'Team member saved.' })
    router.refresh()
  }

  const submitTestimonial = async (e: FormEvent) => {
    e.preventDefault()
    if (!testForm) return
    setBusy(true)
    const res = await saveTestimonialAction({
      ...testForm,
      id: testForm.id || undefined,
      avatarMediaId: testForm.avatarMediaId || null,
    })
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setTestForm(null)
    setFeedback({ type: 'ok', text: 'Testimonial saved.' })
    router.refresh()
  }

  const submitStat = async (e: FormEvent) => {
    e.preventDefault()
    if (!statForm) return
    setBusy(true)
    const res = await saveHeroStatAction({
      ...statForm,
      id: statForm.id || undefined,
    })
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setStatForm(null)
    setFeedback({ type: 'ok', text: 'Hero stat saved.' })
    router.refresh()
  }

  const tabs: Array<{ key: CmsTab; label: string; count: number }> = [
    { key: 'services', label: 'Services', count: services.length },
    { key: 'pricing', label: 'Pricing', count: pricing.length },
    { key: 'team', label: 'Team', count: team.length },
    { key: 'testimonials', label: 'Testimonials', count: testimonials.length },
    { key: 'stats', label: 'Hero Stats', count: stats.length },
  ]

  return (
    <div style={{ display: 'grid', gap: 20 }}>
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
            Content CMS
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 14 }}>
            Manage Services, Pricing, Team, Testimonials, and Hero Stats.
          </p>
        </div>
        <Link href="/" target="_blank" className="btn-secondary" style={{ fontSize: 13 }}>
          Preview Public Site ↗
        </Link>
      </div>

      {/* Tabs */}
      <div
        style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
        role="tablist"
        aria-label="Content sections"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key)
              setFeedback(null)
            }}
            style={{
              padding: '8px 16px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.14)',
              background: tab === t.key ? 'var(--accent)' : 'transparent',
              color: tab === t.key ? '#fff' : 'rgba(255,255,255,0.72)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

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

      {/* ── Services Tab ── */}
      {tab === 'services' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div>
            <button
              type="button"
              onClick={() => {
                setSrvForm({
                  id: '',
                  slug: '',
                  numberLabel: String(services.length + 1).padStart(2, '0'),
                  name: '',
                  description: '',
                  tags: [],
                  previewMedia: [],
                  status: 'draft',
                })
                setTagDraft('')
                setTagError(null)
              }}
              className="btn-primary"
            >
              + New Service
            </button>
          </div>

          {srvForm && (
            <form
              onSubmit={submitService}
              className="glass-dark"
              style={{ borderRadius: 16, padding: 20, display: 'grid', gap: 14 }}
            >
              <div className="contact-row">
                <input
                  aria-label="Service Name"
                  placeholder="Service Name"
                  required
                  value={srvForm.name}
                  onChange={(e) =>
                    setSrvForm({
                      ...srvForm,
                      name: e.target.value,
                      slug: srvForm.id ? srvForm.slug : slugify(e.target.value),
                    })
                  }
                  className="c-input"
                />
                <input
                  aria-label="Service Slug"
                  placeholder="slug"
                  required
                  value={srvForm.slug}
                  onChange={(e) => setSrvForm({ ...srvForm, slug: e.target.value })}
                  className="c-input"
                />
              </div>
              <div className="contact-row">
                <input
                  aria-label="Number Label"
                  placeholder="01"
                  required
                  value={srvForm.numberLabel}
                  onChange={(e) => setSrvForm({ ...srvForm, numberLabel: e.target.value })}
                  className="c-input"
                />
                <select
                  aria-label="Service Status"
                  value={srvForm.status}
                  onChange={(e) =>
                    setSrvForm({ ...srvForm, status: e.target.value as ContentStatus })
                  }
                  className="c-input"
                >
                  <option value="draft" style={{ color: '#000' }}>
                    Draft
                  </option>
                  <option value="published" style={{ color: '#000' }}>
                    Published
                  </option>
                </select>
              </div>
              <textarea
                aria-label="Service Description"
                placeholder="Description"
                required
                rows={3}
                value={srvForm.description}
                onChange={(e) => setSrvForm({ ...srvForm, description: e.target.value })}
                className="c-input"
              />

              {/* Tags Editor */}
              <div
                style={{
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  paddingTop: 12,
                  display: 'grid',
                  gap: 8,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <label htmlFor="service-tag-input" className="label">
                    Tags ({srvForm.tags.length}/8)
                  </label>
                  <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
                    Plain text, 1–40 chars each, no duplicate values
                  </span>
                </div>

                {srvForm.tags.length > 0 && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {srvForm.tags.map((tag, idx) => (
                      <span
                        key={`${tag}-${idx}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 999,
                          background: 'rgba(255,255,255,0.1)',
                          border: '1px solid rgba(255,255,255,0.16)',
                          fontSize: 12,
                        }}
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          aria-label={`Remove tag ${tag}`}
                          onClick={() =>
                            setSrvForm({
                              ...srvForm,
                              tags: srvForm.tags.filter((_, i) => i !== idx),
                            })
                          }
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'rgba(255,255,255,0.75)',
                            cursor: 'pointer',
                            fontSize: 14,
                            lineHeight: 1,
                            padding: 0,
                          }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    id="service-tag-input"
                    aria-label="Add Service Tag"
                    placeholder="Add tag (e.g. Next.js, TypeScript)"
                    value={tagDraft}
                    disabled={srvForm.tags.length >= 8}
                    onChange={(e) => {
                      setTagDraft(e.target.value)
                      if (tagError) setTagError(null)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addServiceTags(tagDraft)
                      }
                    }}
                    className="c-input"
                    style={{ flex: '1 1 220px' }}
                  />
                  <button
                    type="button"
                    disabled={srvForm.tags.length >= 8}
                    onClick={() => addServiceTags(tagDraft)}
                    className="btn-secondary"
                    style={{ padding: '8px 14px', fontSize: 13 }}
                  >
                    + Add Tag
                  </button>
                </div>
                {tagError && (
                  <p role="alert" style={{ color: '#fca5a5', fontSize: 12 }}>
                    {tagError}
                  </p>
                )}
              </div>

              {/* Preview Images Editor */}
              <div
                style={{
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  paddingTop: 12,
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span className="label">Preview Images ({srvForm.previewMedia.length})</span>
                  <button
                    type="button"
                    disabled={
                      imageMediaOptions.length === 0 ||
                      srvForm.previewMedia.length >= 12 ||
                      srvForm.previewMedia.length >= imageMediaOptions.length
                    }
                    onClick={() => {
                      const used = new Set(srvForm.previewMedia.map((p) => p.mediaId))
                      const nextAsset = imageMediaOptions.find((m) => !used.has(m.id))
                      if (!nextAsset) return
                      setSrvForm({
                        ...srvForm,
                        previewMedia: [
                          ...srvForm.previewMedia,
                          { mediaId: nextAsset.id, altText: nextAsset.altText || '' },
                        ],
                      })
                    }}
                    className="btn-secondary"
                    style={{ padding: '6px 12px', fontSize: 12 }}
                  >
                    + Add Preview Image
                  </button>
                </div>

                {imageMediaOptions.length === 0 && (
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)' }}>
                    No image assets found in Media Library.{' '}
                    <Link href="/admin/media" style={{ color: 'var(--accent-2)' }}>
                      Upload images in Media Library
                    </Link>{' '}
                    before attaching previews.
                  </p>
                )}

                {srvForm.previewMedia.map((att, idx) => {
                  const selectedAsset = mediaById.get(att.mediaId)
                  const fallbackAlt = selectedAsset?.altText.trim() ?? ''
                  const bothEmpty = att.altText.trim() === '' && fallbackAlt === ''
                  const usedByOthers = new Set(
                    srvForm.previewMedia.filter((_, i) => i !== idx).map((p) => p.mediaId)
                  )

                  return (
                    <div
                      key={`${att.mediaId}-${idx}`}
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        border: '1px solid rgba(255,255,255,0.1)',
                        background: 'rgba(255,255,255,0.02)',
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          gap: 8,
                          alignItems: 'center',
                          flexWrap: 'wrap',
                        }}
                      >
                        <select
                          aria-label={`Preview image ${idx + 1} asset`}
                          value={att.mediaId}
                          onChange={(e) => {
                            const nextId = e.target.value
                            const nextMedia = mediaById.get(nextId)
                            setSrvForm({
                              ...srvForm,
                              previewMedia: srvForm.previewMedia.map((item, i) =>
                                i === idx
                                  ? {
                                      mediaId: nextId,
                                      altText: item.altText || nextMedia?.altText || '',
                                    }
                                  : item
                              ),
                            })
                          }}
                          className="c-input"
                          style={{ flex: '1 1 220px' }}
                        >
                          {imageMediaOptions.map((m) => (
                            <option
                              key={m.id}
                              value={m.id}
                              disabled={usedByOthers.has(m.id)}
                              style={{ color: '#000' }}
                            >
                              {m.publicId} {m.altText ? `(${m.altText})` : '(no library alt text)'}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={`Move preview image ${idx + 1} up`}
                          onClick={() => moveServicePreview(idx, -1)}
                          className="btn-secondary"
                          style={{ padding: '6px 10px', fontSize: 12 }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === srvForm.previewMedia.length - 1}
                          aria-label={`Move preview image ${idx + 1} down`}
                          onClick={() => moveServicePreview(idx, 1)}
                          className="btn-secondary"
                          style={{ padding: '6px 10px', fontSize: 12 }}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove preview image ${idx + 1}`}
                          onClick={() =>
                            setSrvForm({
                              ...srvForm,
                              previewMedia: srvForm.previewMedia.filter((_, i) => i !== idx),
                            })
                          }
                          style={{
                            padding: '6px 12px',
                            borderRadius: 999,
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

                      <input
                        aria-label={`Preview image ${idx + 1} alt text`}
                        placeholder={
                          fallbackAlt
                            ? `Alt text (leave blank to fall back to "${fallbackAlt}")`
                            : 'Descriptive alt text (required if media item has none)'
                        }
                        value={att.altText}
                        onChange={(e) =>
                          setSrvForm({
                            ...srvForm,
                            previewMedia: srvForm.previewMedia.map((item, i) =>
                              i === idx ? { ...item, altText: e.target.value } : item
                            ),
                          })
                        }
                        className="c-input"
                      />

                      {bothEmpty && (
                        <p
                          role="alert"
                          style={{
                            fontSize: 12,
                            color: '#fcd34d',
                          }}
                        >
                          Warning: both this preview alt text and the selected media asset&apos;s
                          alt text are empty. Add alt text or update the media item so screen
                          readers can describe it.
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" disabled={busy} className="btn-primary">
                  Save Service
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSrvForm(null)
                    setTagDraft('')
                    setTagError(null)
                  }}
                  className="btn-secondary"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {services.map((s, idx) => (
            <div
              key={s.id}
              className="glass-dark"
              style={{
                borderRadius: 14,
                padding: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ color: 'rgba(255,255,255,0.45)', fontSize: 12 }}>
                    {s.numberLabel}
                  </span>
                  <strong>{s.name}</strong>
                  <StatusBadge status={s.status} />
                </div>
                <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13, marginTop: 4 }}>
                  {s.description}
                </p>
                <div
                  style={{
                    display: 'flex',
                    gap: 6,
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    marginTop: 8,
                    fontSize: 12,
                    color: 'rgba(255,255,255,0.52)',
                  }}
                >
                  <span>
                    {s.previewMedia.length} preview image
                    {s.previewMedia.length === 1 ? '' : 's'}
                  </span>
                  <span>·</span>
                  {s.tags.length > 0 ? (
                    s.tags.map((t) => (
                      <span
                        key={t}
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: 'rgba(255,255,255,0.08)',
                          color: 'rgba(255,255,255,0.8)',
                        }}
                      >
                        {t}
                      </span>
                    ))
                  ) : (
                    <span>No tags</span>
                  )}
                </div>
              </div>
              <RowActions
                kind="service"
                id={s.id}
                title={s.name}
                status={s.status}
                index={idx}
                total={services.length}
                busy={busy}
                onEdit={() => {
                  setSrvForm(s)
                  setTagDraft('')
                  setTagError(null)
                }}
                onToggleStatus={handleToggleStatus}
                onReorder={handleReorder}
                onDelete={() => setConfirmDelete({ kind: 'service', id: s.id, label: s.name })}
              />
            </div>
          ))}
        </div>
      )}

      {/* ── Pricing Tab ── */}
      {tab === 'pricing' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div>
            <button
              type="button"
              onClick={() =>
                setPriceForm({
                  id: '',
                  slug: '',
                  name: '',
                  price: '',
                  billingPeriod: '/ project',
                  captionText: null,
                  priceAmount: null,
                  altPriceText: null,
                  altPeriodText: null,
                  altCaptionText: null,
                  altPriceAmount: null,
                  description: '',
                  featured: false,
                  ctaLabel: 'Get Started',
                  status: 'draft',
                  features: [],
                  featuresText: '',
                })
              }
              className="btn-primary"
            >
              + New Pricing Plan
            </button>
          </div>

          {priceForm && (
            <form
              onSubmit={submitPricing}
              className="glass-dark"
              style={{ borderRadius: 16, padding: 20, display: 'grid', gap: 12 }}
            >
              <div className="contact-row">
                <input
                  aria-label="Plan Name"
                  placeholder="Plan Name"
                  required
                  value={priceForm.name}
                  onChange={(e) =>
                    setPriceForm({
                      ...priceForm,
                      name: e.target.value,
                      slug: priceForm.id ? priceForm.slug : slugify(e.target.value),
                    })
                  }
                  className="c-input"
                />
                <input
                  aria-label="Plan Slug"
                  placeholder="slug"
                  required
                  value={priceForm.slug}
                  onChange={(e) => setPriceForm({ ...priceForm, slug: e.target.value })}
                  className="c-input"
                />
              </div>
              <div className="contact-row">
                <input
                  aria-label="Price"
                  placeholder="$1,499"
                  required
                  value={priceForm.price}
                  onChange={(e) => setPriceForm({ ...priceForm, price: e.target.value })}
                  className="c-input"
                />
                <input
                  aria-label="Billing Period"
                  placeholder="/ project"
                  required
                  value={priceForm.billingPeriod}
                  onChange={(e) => setPriceForm({ ...priceForm, billingPeriod: e.target.value })}
                  className="c-input"
                />
              </div>
              <div className="contact-row">
                <input
                  aria-label="Primary Caption"
                  placeholder="Optional caption under price (e.g. Billed monthly)"
                  maxLength={80}
                  value={priceForm.captionText ?? ''}
                  onChange={(e) =>
                    setPriceForm({ ...priceForm, captionText: e.target.value || null })
                  }
                  className="c-input"
                />
                <input
                  aria-label="Primary Numeric Amount"
                  type="number"
                  min={0}
                  step="any"
                  placeholder="Numeric price for % badge (optional)"
                  value={priceForm.priceAmount ?? ''}
                  onChange={(e) =>
                    setPriceForm({
                      ...priceForm,
                      priceAmount: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className="c-input"
                />
              </div>
              <div
                style={{
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  paddingTop: 10,
                  display: 'grid',
                  gap: 10,
                }}
              >
                <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 12 }}>
                  Alternate billing option — leave empty to hide the toggle or keep primary pricing
                  in both toggle states.
                </p>
                <div className="contact-row">
                  <input
                    aria-label="Alternate Price Text"
                    placeholder="Alternate price (e.g. $1,199)"
                    maxLength={40}
                    value={priceForm.altPriceText ?? ''}
                    onChange={(e) =>
                      setPriceForm({ ...priceForm, altPriceText: e.target.value || null })
                    }
                    className="c-input"
                  />
                  <input
                    aria-label="Alternate Billing Period"
                    placeholder="Alternate period (e.g. / month)"
                    maxLength={40}
                    value={priceForm.altPeriodText ?? ''}
                    onChange={(e) =>
                      setPriceForm({ ...priceForm, altPeriodText: e.target.value || null })
                    }
                    className="c-input"
                  />
                </div>
                <div className="contact-row">
                  <input
                    aria-label="Alternate Caption Text"
                    placeholder="Alternate caption (e.g. $120 billed yearly)"
                    maxLength={80}
                    value={priceForm.altCaptionText ?? ''}
                    onChange={(e) =>
                      setPriceForm({ ...priceForm, altCaptionText: e.target.value || null })
                    }
                    className="c-input"
                  />
                  <input
                    aria-label="Alternate Numeric Amount"
                    type="number"
                    min={0}
                    step="any"
                    placeholder="Alternate numeric price for % badge (optional)"
                    value={priceForm.altPriceAmount ?? ''}
                    onChange={(e) =>
                      setPriceForm({
                        ...priceForm,
                        altPriceAmount: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="c-input"
                  />
                </div>
              </div>
              <div className="contact-row">
                <input
                  aria-label="CTA Label"
                  placeholder="Get Started"
                  required
                  value={priceForm.ctaLabel}
                  onChange={(e) => setPriceForm({ ...priceForm, ctaLabel: e.target.value })}
                  className="c-input"
                />
                <select
                  aria-label="Plan Status"
                  value={priceForm.status}
                  onChange={(e) =>
                    setPriceForm({ ...priceForm, status: e.target.value as ContentStatus })
                  }
                  className="c-input"
                >
                  <option value="draft" style={{ color: '#000' }}>
                    Draft
                  </option>
                  <option value="published" style={{ color: '#000' }}>
                    Published
                  </option>
                </select>
              </div>
              <textarea
                aria-label="Plan Description"
                placeholder="Short description"
                required
                rows={2}
                value={priceForm.description}
                onChange={(e) => setPriceForm({ ...priceForm, description: e.target.value })}
                className="c-input"
              />
              <textarea
                aria-label="Plan Features (one per line)"
                placeholder="Features (one per line)"
                rows={4}
                value={priceForm.featuresText}
                onChange={(e) => setPriceForm({ ...priceForm, featuresText: e.target.value })}
                className="c-input"
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={priceForm.featured}
                  onChange={(e) => setPriceForm({ ...priceForm, featured: e.target.checked })}
                />
                Featured (&ldquo;Most Popular&rdquo;)
              </label>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" disabled={busy} className="btn-primary">
                  Save Plan
                </button>
                <button type="button" onClick={() => setPriceForm(null)} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          )}

          {pricing.map((p, idx) => (
            <div
              key={p.id}
              className="glass-dark"
              style={{
                borderRadius: 14,
                padding: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <strong>{p.name}</strong>
                  <span style={{ color: 'var(--accent-2)', fontSize: 13 }}>
                    {p.price} {p.billingPeriod}
                  </span>
                  <StatusBadge status={p.status} />
                </div>
                <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13, marginTop: 4 }}>
                  {p.features.length} features · {p.description}
                </p>
              </div>
              <RowActions
                kind="pricing_plan"
                id={p.id}
                title={p.name}
                status={p.status}
                index={idx}
                total={pricing.length}
                busy={busy}
                onEdit={() => setPriceForm({ ...p, featuresText: p.features.join('\n') })}
                onToggleStatus={handleToggleStatus}
                onReorder={handleReorder}
                onDelete={() => setConfirmDelete({ kind: 'pricing_plan', id: p.id, label: p.name })}
              />
            </div>
          ))}
        </div>
      )}

      {/* ── Team Tab ── */}
      {tab === 'team' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div>
            <button
              type="button"
              onClick={() =>
                setTeamForm({
                  id: '',
                  slug: '',
                  name: '',
                  role: '',
                  icon: '✨',
                  bio: '',
                  avatarMediaId: null,
                  status: 'draft',
                })
              }
              className="btn-primary"
            >
              + New Team Member
            </button>
          </div>

          {teamForm && (
            <form
              onSubmit={submitTeam}
              className="glass-dark"
              style={{ borderRadius: 16, padding: 20, display: 'grid', gap: 12 }}
            >
              <div className="contact-row">
                <input
                  aria-label="Member Name"
                  placeholder="Name"
                  required
                  value={teamForm.name}
                  onChange={(e) =>
                    setTeamForm({
                      ...teamForm,
                      name: e.target.value,
                      slug: teamForm.id ? teamForm.slug : slugify(e.target.value),
                    })
                  }
                  className="c-input"
                />
                <input
                  aria-label="Member Slug"
                  placeholder="slug"
                  required
                  value={teamForm.slug}
                  onChange={(e) => setTeamForm({ ...teamForm, slug: e.target.value })}
                  className="c-input"
                />
              </div>
              <div className="contact-row">
                <input
                  aria-label="Role"
                  placeholder="Role (e.g. Creative Director)"
                  required
                  value={teamForm.role}
                  onChange={(e) => setTeamForm({ ...teamForm, role: e.target.value })}
                  className="c-input"
                />
                <input
                  aria-label="Emoji Icon"
                  placeholder="✨"
                  required
                  value={teamForm.icon}
                  onChange={(e) => setTeamForm({ ...teamForm, icon: e.target.value })}
                  className="c-input"
                />
              </div>
              <div className="contact-row">
                <select
                  aria-label="Avatar Media"
                  value={teamForm.avatarMediaId ?? ''}
                  onChange={(e) =>
                    setTeamForm({ ...teamForm, avatarMediaId: e.target.value || null })
                  }
                  className="c-input"
                >
                  <option value="" style={{ color: '#000' }}>
                    -- No Avatar Image (use icon) --
                  </option>
                  {mediaOptions
                    .filter((m) => m.resourceType === 'image')
                    .map((m) => (
                      <option key={m.id} value={m.id} style={{ color: '#000' }}>
                        {m.publicId}
                      </option>
                    ))}
                </select>
                <select
                  aria-label="Member Status"
                  value={teamForm.status}
                  onChange={(e) =>
                    setTeamForm({ ...teamForm, status: e.target.value as ContentStatus })
                  }
                  className="c-input"
                >
                  <option value="draft" style={{ color: '#000' }}>
                    Draft
                  </option>
                  <option value="published" style={{ color: '#000' }}>
                    Published
                  </option>
                </select>
              </div>
              <textarea
                aria-label="Bio"
                placeholder="Short bio"
                required
                rows={2}
                value={teamForm.bio}
                onChange={(e) => setTeamForm({ ...teamForm, bio: e.target.value })}
                className="c-input"
              />
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" disabled={busy} className="btn-primary">
                  Save Member
                </button>
                <button type="button" onClick={() => setTeamForm(null)} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          )}

          {team.map((m, idx) => (
            <div
              key={m.id}
              className="glass-dark"
              style={{
                borderRadius: 14,
                padding: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span>{m.icon}</span>
                  <strong>{m.name}</strong>
                  <span style={{ color: 'rgba(255,255,255,0.55)', fontSize: 13 }}>{m.role}</span>
                  <StatusBadge status={m.status} />
                </div>
                <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13, marginTop: 4 }}>
                  {m.bio}
                </p>
              </div>
              <RowActions
                kind="team_member"
                id={m.id}
                title={m.name}
                status={m.status}
                index={idx}
                total={team.length}
                busy={busy}
                onEdit={() => setTeamForm(m)}
                onToggleStatus={handleToggleStatus}
                onReorder={handleReorder}
                onDelete={() => setConfirmDelete({ kind: 'team_member', id: m.id, label: m.name })}
              />
            </div>
          ))}
        </div>
      )}

      {/* ── Testimonials Tab ── */}
      {tab === 'testimonials' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div>
            <button
              type="button"
              onClick={() =>
                setTestForm({
                  id: '',
                  slug: '',
                  authorName: '',
                  authorRole: '',
                  company: '',
                  quote: '',
                  avatarMediaId: null,
                  status: 'draft',
                })
              }
              className="btn-primary"
            >
              + New Testimonial
            </button>
          </div>

          {testForm && (
            <form
              onSubmit={submitTestimonial}
              className="glass-dark"
              style={{ borderRadius: 16, padding: 20, display: 'grid', gap: 12 }}
            >
              <div className="contact-row">
                <input
                  aria-label="Author Name"
                  placeholder="Author Name"
                  required
                  value={testForm.authorName}
                  onChange={(e) =>
                    setTestForm({
                      ...testForm,
                      authorName: e.target.value,
                      slug: testForm.id ? testForm.slug : slugify(e.target.value),
                    })
                  }
                  className="c-input"
                />
                <input
                  aria-label="Testimonial Slug"
                  placeholder="slug"
                  required
                  value={testForm.slug}
                  onChange={(e) => setTestForm({ ...testForm, slug: e.target.value })}
                  className="c-input"
                />
              </div>
              <div className="contact-row">
                <input
                  aria-label="Author Role"
                  placeholder="Founder / CTO"
                  required
                  value={testForm.authorRole}
                  onChange={(e) => setTestForm({ ...testForm, authorRole: e.target.value })}
                  className="c-input"
                />
                <input
                  aria-label="Company"
                  placeholder="Company (optional)"
                  value={testForm.company}
                  onChange={(e) => setTestForm({ ...testForm, company: e.target.value })}
                  className="c-input"
                />
              </div>
              <div className="contact-row">
                <select
                  aria-label="Testimonial Avatar"
                  value={testForm.avatarMediaId ?? ''}
                  onChange={(e) =>
                    setTestForm({ ...testForm, avatarMediaId: e.target.value || null })
                  }
                  className="c-input"
                >
                  <option value="" style={{ color: '#000' }}>
                    -- No Avatar Image --
                  </option>
                  {mediaOptions
                    .filter((m) => m.resourceType === 'image')
                    .map((m) => (
                      <option key={m.id} value={m.id} style={{ color: '#000' }}>
                        {m.publicId}
                      </option>
                    ))}
                </select>
                <select
                  aria-label="Testimonial Status"
                  value={testForm.status}
                  onChange={(e) =>
                    setTestForm({ ...testForm, status: e.target.value as ContentStatus })
                  }
                  className="c-input"
                >
                  <option value="draft" style={{ color: '#000' }}>
                    Draft
                  </option>
                  <option value="published" style={{ color: '#000' }}>
                    Published
                  </option>
                </select>
              </div>
              <textarea
                aria-label="Quote"
                placeholder="Verified client quote"
                required
                rows={3}
                value={testForm.quote}
                onChange={(e) => setTestForm({ ...testForm, quote: e.target.value })}
                className="c-input"
              />
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" disabled={busy} className="btn-primary">
                  Save Testimonial
                </button>
                <button type="button" onClick={() => setTestForm(null)} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          )}

          {testimonials.length === 0 ? (
            <div
              className="glass-dark"
              style={{
                borderRadius: 14,
                padding: 24,
                color: 'rgba(255,255,255,0.55)',
                fontSize: 14,
              }}
            >
              No testimonials yet. Only add real, verified client quotes.
            </div>
          ) : (
            testimonials.map((t, idx) => (
              <div
                key={t.id}
                className="glass-dark"
                style={{
                  borderRadius: 14,
                  padding: 16,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <strong>{t.authorName}</strong>
                    <span style={{ color: 'rgba(255,255,255,0.55)', fontSize: 13 }}>
                      {t.authorRole}
                    </span>
                    <StatusBadge status={t.status} />
                  </div>
                  <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13, marginTop: 4 }}>
                    &ldquo;{t.quote}&rdquo;
                  </p>
                </div>
                <RowActions
                  kind="testimonial"
                  id={t.id}
                  title={t.authorName}
                  status={t.status}
                  index={idx}
                  total={testimonials.length}
                  busy={busy}
                  onEdit={() => setTestForm(t)}
                  onToggleStatus={handleToggleStatus}
                  onReorder={handleReorder}
                  onDelete={() =>
                    setConfirmDelete({ kind: 'testimonial', id: t.id, label: t.authorName })
                  }
                />
              </div>
            ))
          )}
        </div>
      )}

      {/* ── Hero Stats Tab ── */}
      {tab === 'stats' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div>
            <button
              type="button"
              onClick={() =>
                setStatForm({
                  id: '',
                  slug: '',
                  value: '',
                  label: '',
                  status: 'draft',
                })
              }
              className="btn-primary"
            >
              + New Hero Stat
            </button>
          </div>

          {statForm && (
            <form
              onSubmit={submitStat}
              className="glass-dark"
              style={{ borderRadius: 16, padding: 20, display: 'grid', gap: 12 }}
            >
              <div className="contact-row">
                <input
                  aria-label="Stat Value"
                  placeholder="50+"
                  required
                  value={statForm.value}
                  onChange={(e) => setStatForm({ ...statForm, value: e.target.value })}
                  className="c-input"
                />
                <input
                  aria-label="Stat Label"
                  placeholder="Projects Delivered"
                  required
                  value={statForm.label}
                  onChange={(e) =>
                    setStatForm({
                      ...statForm,
                      label: e.target.value,
                      slug: statForm.id ? statForm.slug : slugify(e.target.value),
                    })
                  }
                  className="c-input"
                />
              </div>
              <div className="contact-row">
                <input
                  aria-label="Stat Slug"
                  placeholder="slug"
                  required
                  value={statForm.slug}
                  onChange={(e) => setStatForm({ ...statForm, slug: e.target.value })}
                  className="c-input"
                />
                <select
                  aria-label="Stat Status"
                  value={statForm.status}
                  onChange={(e) =>
                    setStatForm({ ...statForm, status: e.target.value as ContentStatus })
                  }
                  className="c-input"
                >
                  <option value="draft" style={{ color: '#000' }}>
                    Draft
                  </option>
                  <option value="published" style={{ color: '#000' }}>
                    Published
                  </option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" disabled={busy} className="btn-primary">
                  Save Stat
                </button>
                <button type="button" onClick={() => setStatForm(null)} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          )}

          {stats.map((st, idx) => (
            <div
              key={st.id}
              className="glass-dark"
              style={{
                borderRadius: 14,
                padding: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <strong className="display" style={{ fontSize: '1.35rem' }}>
                  {st.value}
                </strong>
                <span style={{ color: 'rgba(255,255,255,0.75)', fontSize: 14 }}>{st.label}</span>
                <StatusBadge status={st.status} />
              </div>
              <RowActions
                kind="hero_stat"
                id={st.id}
                title={st.label}
                status={st.status}
                index={idx}
                total={stats.length}
                busy={busy}
                onEdit={() => setStatForm(st)}
                onToggleStatus={handleToggleStatus}
                onReorder={handleReorder}
                onDelete={() => setConfirmDelete({ kind: 'hero_stat', id: st.id, label: st.label })}
              />
            </div>
          ))}
        </div>
      )}

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm deletion"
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
            style={{ maxWidth: 420, width: '100%', borderRadius: 20, padding: 24 }}
          >
            <h3 className="display" style={{ fontSize: '1.25rem', marginBottom: 10 }}>
              Delete &ldquo;{confirmDelete.label}&rdquo;?
            </h3>
            <p style={{ color: 'rgba(255,255,255,0.68)', fontSize: 14, marginBottom: 18 }}>
              This action cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={executeDelete}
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
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
