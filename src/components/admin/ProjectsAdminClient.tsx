'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ContentStatus, ProjectMediaSlot } from '@/db/schema'
import {
  deleteProjectAction,
  reorderProjectAction,
  saveProjectAction,
  setProjectStatusAction,
} from '@/app/admin/actions/projects'

export interface AdminProjectMediaRow {
  id: string
  slot: ProjectMediaSlot
  mediaId: string | null
  fallbackUrl: string | null
  altText: string
  showInProductsCollage: boolean
  productsSortOrder: number
}

export interface AdminProjectRow {
  id: string
  slug: string
  numberLabel: string
  category: string
  title: string
  summary: string
  description: string
  clientName: string | null
  projectUrl: string | null
  deliverables: string[]
  featured: boolean
  status: ContentStatus
  sortOrder: number
  mediaAttachments: AdminProjectMediaRow[]
}

export interface MediaOption {
  id: string
  publicId: string
  secureUrl: string
  resourceType: string
  altText: string
}

interface ProjectsAdminClientProps {
  projects: AdminProjectRow[]
  mediaOptions: MediaOption[]
  projectsSectionVisible?: boolean
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export default function ProjectsAdminClient({
  projects,
  mediaOptions,
  projectsSectionVisible = true,
}: ProjectsAdminClientProps) {
  const router = useRouter()
  const [editingId, setEditingId] = useState<string | 'new' | null>(null)
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [numberLabel, setNumberLabel] = useState('04')
  const [category, setCategory] = useState('')
  const [summary, setSummary] = useState('')
  const [description, setDescription] = useState('')
  const [clientName, setClientName] = useState('')
  const [projectUrl, setProjectUrl] = useState('')
  const [deliverablesText, setDeliverablesText] = useState('')
  const [featured, setFeatured] = useState(true)
  const [status, setStatus] = useState<ContentStatus>('draft')
  const [attachments, setAttachments] = useState<
    Array<{
      slot: ProjectMediaSlot
      mediaId: string
      fallbackUrl: string
      altText: string
      showInProductsCollage: boolean
      productsSortOrder: number
    }>
  >([])
  const [confirmDelete, setConfirmDelete] = useState<AdminProjectRow | null>(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const mediaTypeById = new Map(mediaOptions.map((m) => [m.id, m.resourceType]))
  const otherCollageCount = projects
    .filter((p) => p.id !== editingId)
    .reduce(
      (sum, p) => sum + p.mediaAttachments.filter((att) => att.showInProductsCollage).length,
      0
    )
  const activeCollageCount =
    otherCollageCount + attachments.filter((att) => att.showInProductsCollage).length

  const openNew = () => {
    setEditingId('new')
    setTitle('')
    setSlug('')
    setNumberLabel(String(projects.length + 1).padStart(2, '0'))
    setCategory('')
    setSummary('')
    setDescription('')
    setClientName('')
    setProjectUrl('')
    setDeliverablesText('')
    setFeatured(true)
    setStatus('draft')
    setAttachments([
      {
        slot: 'c2',
        mediaId: '',
        fallbackUrl: '',
        altText: '',
        showInProductsCollage: false,
        productsSortOrder: 0,
      },
    ])
    setFeedback(null)
  }

  const openEdit = (p: AdminProjectRow) => {
    setEditingId(p.id)
    setTitle(p.title)
    setSlug(p.slug)
    setNumberLabel(p.numberLabel)
    setCategory(p.category)
    setSummary(p.summary)
    setDescription(p.description)
    setClientName(p.clientName ?? '')
    setProjectUrl(p.projectUrl ?? '')
    setDeliverablesText(p.deliverables.join(', '))
    setFeatured(p.featured)
    setStatus(p.status)
    setAttachments(
      p.mediaAttachments.map((att) => ({
        slot: att.slot,
        mediaId: att.mediaId ?? '',
        fallbackUrl: att.fallbackUrl ?? '',
        altText: att.altText,
        showInProductsCollage: att.showInProductsCollage,
        productsSortOrder: att.productsSortOrder,
      }))
    )
    setFeedback(null)
  }

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setBusy(true)
    setFeedback(null)
    const result = await saveProjectAction({
      id: editingId === 'new' ? undefined : (editingId ?? undefined),
      title,
      slug,
      numberLabel,
      category,
      summary,
      description,
      clientName: clientName || null,
      projectUrl: projectUrl || null,
      deliverables: deliverablesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      featured,
      status,
      mediaAttachments: attachments.map((att) => ({
        slot: att.slot,
        mediaId: att.mediaId || null,
        fallbackUrl: att.fallbackUrl || null,
        altText: att.altText,
        showInProductsCollage: att.showInProductsCollage,
        productsSortOrder: att.productsSortOrder,
      })),
    })
    setBusy(false)

    if (!result.ok) {
      setFeedback({ type: 'err', text: result.error })
      return
    }
    setEditingId(null)
    setFeedback({ type: 'ok', text: 'Project saved.' })
    router.refresh()
  }

  const handleToggleStatus = async (p: AdminProjectRow) => {
    setBusy(true)
    setFeedback(null)
    const next: ContentStatus = p.status === 'published' ? 'draft' : 'published'
    const res = await setProjectStatusAction(p.id, p.slug, next)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setFeedback({ type: 'ok', text: `Project "${p.title}" set to ${next}.` })
    router.refresh()
  }

  const handleReorder = async (id: string, dir: 'up' | 'down') => {
    setBusy(true)
    const res = await reorderProjectAction(id, dir)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    router.refresh()
  }

  const handleDelete = async () => {
    if (!confirmDelete) return
    setBusy(true)
    const res = await deleteProjectAction(confirmDelete.id, confirmDelete.slug)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setConfirmDelete(null)
    setFeedback({ type: 'ok', text: 'Project deleted.' })
    router.refresh()
  }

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
            Projects &amp; Case Studies
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 14 }}>
            Draft, preview, reorder, and publish case studies. Unconfirmed projects remain drafts
            until published.
          </p>
        </div>
        <button type="button" onClick={openNew} className="btn-primary">
          + New Project
        </button>
      </div>

      {!projectsSectionVisible && (
        <div
          role="status"
          data-testid="projects-hidden-notice"
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            background: 'rgba(245,158,11,0.12)',
            border: '1px solid rgba(245,158,11,0.35)',
            color: '#fcd34d',
            fontSize: 13,
            lineHeight: 1.6,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span>
            The Projects section is hidden on the website. Collage projects still appear in Products
            we offer.
          </span>
          <Link
            href="/admin/settings#sections"
            style={{
              color: '#fff',
              fontWeight: 600,
              textDecoration: 'underline',
              whiteSpace: 'nowrap',
            }}
          >
            Open Sections switch
          </Link>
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

      {editingId && (
        <form
          onSubmit={handleSave}
          className="glass-dark"
          style={{ borderRadius: 18, padding: 24, display: 'grid', gap: 14 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 className="display" style={{ fontSize: '1.35rem' }}>
              {editingId === 'new' ? 'Create Project' : 'Edit Project'}
            </h2>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="btn-secondary"
              style={{ padding: '6px 14px', fontSize: 12 }}
            >
              Close
            </button>
          </div>

          <div className="contact-row">
            <div>
              <label
                htmlFor="proj-title"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Title
              </label>
              <input
                id="proj-title"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (editingId === 'new') setSlug(slugify(e.target.value))
                }}
                className="c-input"
              />
            </div>
            <div>
              <label
                htmlFor="proj-slug"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Slug
              </label>
              <input
                id="proj-slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="c-input"
              />
            </div>
          </div>

          <div className="contact-row">
            <div>
              <label
                htmlFor="proj-num"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Number Label
              </label>
              <input
                id="proj-num"
                required
                value={numberLabel}
                onChange={(e) => setNumberLabel(e.target.value)}
                className="c-input"
              />
            </div>
            <div>
              <label
                htmlFor="proj-cat"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Category
              </label>
              <input
                id="proj-cat"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Web Platform, Branding..."
                className="c-input"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="proj-summary"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Summary
            </label>
            <textarea
              id="proj-summary"
              required
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="c-input"
            />
          </div>

          <div>
            <label
              htmlFor="proj-desc"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Full Case Study Overview
            </label>
            <textarea
              id="proj-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="c-input"
            />
          </div>

          <div className="contact-row">
            <div>
              <label
                htmlFor="proj-client"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Client Name (optional)
              </label>
              <input
                id="proj-client"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="c-input"
              />
            </div>
            <div>
              <label
                htmlFor="proj-url"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Live URL (optional)
              </label>
              <input
                id="proj-url"
                value={projectUrl}
                onChange={(e) => setProjectUrl(e.target.value)}
                placeholder="https://..."
                className="c-input"
              />
            </div>
          </div>

          <div className="contact-row">
            <div>
              <label
                htmlFor="proj-deliv"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Deliverables (comma-separated)
              </label>
              <input
                id="proj-deliv"
                value={deliverablesText}
                onChange={(e) => setDeliverablesText(e.target.value)}
                placeholder="Design System, Next.js App"
                className="c-input"
              />
            </div>
            <div>
              <label
                htmlFor="proj-status"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Status
              </label>
              <select
                id="proj-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ContentStatus)}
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
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
            />
            Featured on Homepage
          </label>

          {/* Media attachments */}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 14 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <span className="label">Attached Media</span>
              <button
                type="button"
                onClick={() =>
                  setAttachments((prev) => [
                    ...prev,
                    {
                      slot: 'gallery',
                      mediaId: '',
                      fallbackUrl: '',
                      altText: '',
                      showInProductsCollage: false,
                      productsSortOrder: 0,
                    },
                  ])
                }
                className="btn-secondary"
                style={{ padding: '5px 12px', fontSize: 12 }}
              >
                + Add Attachment
              </button>
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.62)', marginBottom: 8 }}>
              Products collage slots used: <strong>{activeCollageCount} / 20</strong> (uploaded
              Media Library images only; published projects only).
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {attachments.map((att, idx) => {
                const isLibraryImage =
                  Boolean(att.mediaId) && mediaTypeById.get(att.mediaId) === 'image'
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'grid',
                      gap: 8,
                      padding: 10,
                      borderRadius: 10,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.08)',
                    }}
                  >
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '110px 1fr 1fr auto',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <select
                        aria-label={`Attachment ${idx + 1} slot`}
                        value={att.slot}
                        onChange={(e) => {
                          const val = e.target.value as ProjectMediaSlot
                          setAttachments((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, slot: val } : item))
                          )
                        }}
                        className="c-input"
                      >
                        <option value="c1a" style={{ color: '#000' }}>
                          c1a
                        </option>
                        <option value="c1b" style={{ color: '#000' }}>
                          c1b
                        </option>
                        <option value="c2" style={{ color: '#000' }}>
                          c2 (main)
                        </option>
                        <option value="gallery" style={{ color: '#000' }}>
                          gallery
                        </option>
                      </select>

                      <select
                        aria-label={`Attachment ${idx + 1} library media`}
                        value={att.mediaId}
                        onChange={(e) => {
                          const val = e.target.value
                          const nextIsImg = Boolean(val) && mediaTypeById.get(val) === 'image'
                          setAttachments((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    mediaId: val,
                                    showInProductsCollage: nextIsImg
                                      ? item.showInProductsCollage
                                      : false,
                                  }
                                : item
                            )
                          )
                        }}
                        className="c-input"
                      >
                        <option value="" style={{ color: '#000' }}>
                          -- Select from Media Library --
                        </option>
                        {mediaOptions.map((m) => (
                          <option key={m.id} value={m.id} style={{ color: '#000' }}>
                            {m.publicId} ({m.resourceType})
                          </option>
                        ))}
                      </select>

                      <input
                        aria-label={`Attachment ${idx + 1} fallback URL`}
                        value={att.fallbackUrl}
                        placeholder="Or existing fallback URL"
                        onChange={(e) => {
                          const val = e.target.value
                          setAttachments((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, fallbackUrl: val } : item
                            )
                          )
                        }}
                        className="c-input"
                      />

                      <button
                        type="button"
                        onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                        style={{
                          padding: '8px 10px',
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

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr auto auto',
                        gap: 10,
                        alignItems: 'center',
                      }}
                    >
                      <input
                        aria-label={`Attachment ${idx + 1} alt text`}
                        value={att.altText}
                        maxLength={240}
                        placeholder="Image alt text (falls back to library/project title)"
                        onChange={(e) => {
                          const val = e.target.value
                          setAttachments((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, altText: val } : item))
                          )
                        }}
                        className="c-input"
                      />
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 12,
                          color: isLibraryImage
                            ? 'rgba(255,255,255,0.88)'
                            : 'rgba(255,255,255,0.4)',
                          cursor: isLibraryImage ? 'pointer' : 'not-allowed',
                          whiteSpace: 'nowrap',
                        }}
                        title={
                          isLibraryImage
                            ? 'Include this image in the homepage Products collage'
                            : 'Select a Cloudinary image from Media Library first'
                        }
                      >
                        <input
                          type="checkbox"
                          checked={att.showInProductsCollage}
                          disabled={
                            !isLibraryImage ||
                            (!att.showInProductsCollage && activeCollageCount >= 20)
                          }
                          onChange={(e) => {
                            const checked = e.target.checked
                            setAttachments((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, showInProductsCollage: checked } : item
                              )
                            )
                          }}
                        />
                        Show in Products collage
                      </label>
                      {att.showInProductsCollage && (
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 12,
                            color: 'rgba(255,255,255,0.75)',
                          }}
                        >
                          Order
                          <input
                            type="number"
                            min={0}
                            max={999}
                            aria-label={`Attachment ${idx + 1} collage order`}
                            value={att.productsSortOrder}
                            onChange={(e) => {
                              const nextOrder = Math.max(0, Number(e.target.value) || 0)
                              setAttachments((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, productsSortOrder: nextOrder } : item
                                )
                              )
                            }}
                            className="c-input"
                            style={{ width: 68, padding: '6px 8px' }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? 'Saving…' : 'Save Project'}
            </button>
          </div>
        </form>
      )}

      {/* Projects list */}
      <div style={{ display: 'grid', gap: 12 }}>
        {projects.map((p, idx) => {
          const collageCount = p.mediaAttachments.filter((a) => a.showInProductsCollage).length
          return (
            <div
              key={p.id}
              className="glass-dark"
              style={{
                borderRadius: 16,
                padding: 18,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                  <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)' }}>
                    {p.numberLabel}
                  </span>
                  <strong style={{ fontSize: 16 }}>{p.title}</strong>
                  <span
                    style={{
                      fontSize: 11,
                      padding: '2px 8px',
                      borderRadius: 999,
                      textTransform: 'uppercase',
                      background:
                        p.status === 'published' ? 'rgba(34,197,94,0.16)' : 'rgba(245,158,11,0.16)',
                      color: p.status === 'published' ? '#86efac' : '#fcd34d',
                    }}
                  >
                    {p.status}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>
                  /{p.slug} · {p.category} · {p.mediaAttachments.length} media attachment(s)
                  {collageCount > 0 ? ` · ${collageCount} in Products collage` : ''}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={busy || idx === 0}
                  onClick={() => handleReorder(p.id, 'up')}
                  className="btn-secondary"
                  style={{ padding: '6px 10px', fontSize: 12 }}
                  aria-label={`Move ${p.title} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={busy || idx === projects.length - 1}
                  onClick={() => handleReorder(p.id, 'down')}
                  className="btn-secondary"
                  style={{ padding: '6px 10px', fontSize: 12 }}
                  aria-label={`Move ${p.title} down`}
                >
                  ↓
                </button>
                <Link
                  href={`/projects/${p.slug}?preview=1`}
                  target="_blank"
                  className="btn-secondary"
                  style={{ padding: '6px 12px', fontSize: 12 }}
                >
                  Preview ↗
                </Link>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleStatus(p)}
                  className="btn-secondary"
                  style={{ padding: '6px 12px', fontSize: 12 }}
                >
                  {p.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="btn-primary"
                  style={{ padding: '6px 14px', fontSize: 12 }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(p)}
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
            </div>
          )
        })}
      </div>

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm project deletion"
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
              Delete &ldquo;{confirmDelete.title}&rdquo;?
            </h3>
            <p style={{ color: 'rgba(255,255,255,0.68)', fontSize: 14, marginBottom: 18 }}>
              This permanently deletes the project and its attachment records.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="btn-secondary"
                style={{ padding: '8px 14px', fontSize: 13 }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDelete}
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
