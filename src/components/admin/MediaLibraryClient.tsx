'use client'

import { useState } from 'react'
import MediaUploader, { type UploadedMediaRecord } from './MediaUploader'
import MediaRenderer from '@/components/public/MediaRenderer'

interface MediaLibraryClientProps {
  initialItems: UploadedMediaRecord[]
  cloudinaryError: string | null
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function MediaLibraryClient({
  initialItems,
  cloudinaryError,
}: MediaLibraryClientProps) {
  const [items, setItems] = useState<UploadedMediaRecord[]>(initialItems)
  const [filter, setFilter] = useState<'all' | 'image' | 'video' | 'raw'>('all')
  const [editing, setEditing] = useState<UploadedMediaRecord | null>(null)
  const [editAlt, setEditAlt] = useState('')
  const [editCaption, setEditCaption] = useState('')
  const [editCaptionsUrl, setEditCaptionsUrl] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<{
    item: UploadedMediaRecord
    usages: string[]
  } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const filtered = items.filter((item) => filter === 'all' || item.resourceType === filter)

  const openEdit = (item: UploadedMediaRecord) => {
    setEditing(item)
    setEditAlt(item.altText)
    setEditCaption(item.caption ?? '')
    setEditCaptionsUrl(item.captionsUrl ?? '')
  }

  const saveEdit = async () => {
    if (!editing) return
    setBusyId(editing.id)
    setFeedback(null)
    try {
      const res = await fetch(`/api/media/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          altText: editAlt,
          caption: editCaption || null,
          captionsUrl: editCaptionsUrl || null,
        }),
      })
      const json = (await res.json()) as { media?: UploadedMediaRecord; error?: string }
      if (!res.ok || !json.media) {
        setFeedback({ type: 'err', text: json.error || 'Failed to update metadata.' })
        return
      }
      setItems((prev) => prev.map((it) => (it.id === editing.id ? json.media! : it)))
      setEditing(null)
      setFeedback({ type: 'ok', text: 'Media metadata updated.' })
    } catch {
      setFeedback({ type: 'err', text: 'Network error updating metadata.' })
    } finally {
      setBusyId(null)
    }
  }

  const requestDelete = async (item: UploadedMediaRecord) => {
    setBusyId(item.id)
    setFeedback(null)
    try {
      const res = await fetch(`/api/media/${item.id}`)
      const json = (await res.json()) as { usages?: string[]; error?: string }
      setDeleteTarget({ item, usages: json.usages ?? [] })
    } catch {
      setDeleteTarget({ item, usages: [] })
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const targetId = deleteTarget.item.id
    setBusyId(targetId)
    setFeedback(null)
    try {
      const res = await fetch(`/api/media/${targetId}`, { method: 'DELETE' })
      const json = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok) {
        setFeedback({ type: 'err', text: json.error || 'Failed to delete media.' })
        return
      }
      setItems((prev) => prev.filter((it) => it.id !== targetId))
      setDeleteTarget(null)
      setFeedback({ type: 'ok', text: 'Media deleted from Cloudinary and database.' })
    } catch {
      setFeedback({ type: 'err', text: 'Network error deleting media.' })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      {cloudinaryError && (
        <div
          role="alert"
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
          <strong>Cloudinary Configuration Warning:</strong> {cloudinaryError}. Uploads and
          Cloudinary deletions will fail until `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
          `CLOUDINARY_API_SECRET` belong to the same Cloudinary cloud.
        </div>
      )}

      <MediaUploader
        onUploaded={(record) => {
          setItems((prev) => [record, ...prev])
        }}
      />

      {feedback && (
        <p
          role={feedback.type === 'err' ? 'alert' : 'status'}
          style={{
            fontSize: 13,
            color: feedback.type === 'err' ? '#fca5a5' : '#86efac',
          }}
        >
          {feedback.text}
        </p>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {(['all', 'image', 'video', 'raw'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            style={{
              padding: '7px 14px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.14)',
              background: filter === t ? 'var(--accent)' : 'transparent',
              color: filter === t ? '#fff' : 'rgba(255,255,255,0.7)',
              fontSize: 12,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              cursor: 'pointer',
            }}
          >
            {t === 'raw' ? 'Captions' : t}
          </button>
        ))}
        <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginLeft: 'auto' }}>
          {filtered.length} asset{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div
          className="glass-dark"
          style={{
            borderRadius: 16,
            padding: 36,
            textAlign: 'center',
            color: 'rgba(255,255,255,0.55)',
          }}
        >
          No media assets found in this filter.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))',
            gap: 16,
          }}
        >
          {filtered.map((item) => (
            <div
              key={item.id}
              className="glass-dark"
              style={{
                borderRadius: 16,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                {item.resourceType === 'raw' ? (
                  <div
                    style={{
                      height: 160,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: '#0f1014',
                      fontSize: 13,
                      color: 'rgba(255,255,255,0.7)',
                    }}
                  >
                    Captions ({item.format})
                  </div>
                ) : (
                  <MediaRenderer
                    asset={{
                      id: item.id,
                      url: item.secureUrl,
                      resourceType: item.resourceType,
                      altText: item.altText,
                      posterUrl: item.posterUrl,
                      captionsUrl: item.captionsUrl,
                      width: item.width,
                      height: item.height,
                    }}
                    width={480}
                    height={300}
                    style={{ width: '100%', height: 170, objectFit: 'cover', display: 'block' }}
                  />
                )}
                <div style={{ padding: 14 }}>
                  <div
                    style={{
                      fontSize: 11,
                      textTransform: 'uppercase',
                      color: 'var(--accent-2)',
                      marginBottom: 4,
                    }}
                  >
                    {item.resourceType} · {item.format} · {formatBytes(item.bytes)}
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      color: '#fff',
                      wordBreak: 'break-all',
                      marginBottom: 4,
                    }}
                  >
                    {item.publicId}
                  </div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)' }}>
                    Alt: {item.altText || '(none)'}
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: '0 14px 14px',
                  display: 'flex',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="btn-secondary"
                  style={{ padding: '6px 12px', fontSize: 12 }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(item.secureUrl)}
                  className="btn-secondary"
                  style={{ padding: '6px 12px', fontSize: 12 }}
                >
                  Copy URL
                </button>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => requestDelete(item)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: '1px solid rgba(239,68,68,0.4)',
                    background: 'rgba(239,68,68,0.12)',
                    color: '#fca5a5',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit media metadata"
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
            style={{ maxWidth: 460, width: '100%', borderRadius: 20, padding: 24 }}
          >
            <h3 className="display" style={{ fontSize: '1.3rem', marginBottom: 14 }}>
              Edit Media Metadata
            </h3>
            <div style={{ display: 'grid', gap: 12 }}>
              <div>
                <label
                  htmlFor="edit-alt"
                  className="label"
                  style={{ display: 'block', marginBottom: 6 }}
                >
                  Alt Text
                </label>
                <input
                  id="edit-alt"
                  value={editAlt}
                  onChange={(e) => setEditAlt(e.target.value)}
                  className="c-input"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-cap"
                  className="label"
                  style={{ display: 'block', marginBottom: 6 }}
                >
                  Caption
                </label>
                <input
                  id="edit-cap"
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  className="c-input"
                />
              </div>
              {editing.resourceType === 'video' && (
                <div>
                  <label
                    htmlFor="edit-vtt"
                    className="label"
                    style={{ display: 'block', marginBottom: 6 }}
                  >
                    Captions (.vtt) URL
                  </label>
                  <input
                    id="edit-vtt"
                    value={editCaptionsUrl}
                    onChange={(e) => setEditCaptionsUrl(e.target.value)}
                    placeholder="https://res.cloudinary.com/.../captions.vtt"
                    className="c-input"
                  />
                </div>
              )}
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="btn-secondary"
                  style={{ padding: '8px 16px', fontSize: 13 }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyId === editing.id}
                  onClick={saveEdit}
                  className="btn-primary"
                  style={{ padding: '8px 18px', fontSize: 13 }}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog with Usage Warning */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm media deletion"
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
            style={{ maxWidth: 460, width: '100%', borderRadius: 20, padding: 24 }}
          >
            <h3 className="display" style={{ fontSize: '1.3rem', marginBottom: 10 }}>
              Delete Media Asset?
            </h3>
            <p
              style={{
                color: 'rgba(255,255,255,0.7)',
                fontSize: 14,
                lineHeight: 1.6,
                marginBottom: 12,
              }}
            >
              This permanently removes <strong>{deleteTarget.item.publicId}</strong> from Cloudinary
              and the database.
            </p>
            {deleteTarget.usages.length > 0 && (
              <div
                role="alert"
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: 'rgba(245,158,11,0.14)',
                  border: '1px solid rgba(245,158,11,0.35)',
                  color: '#fcd34d',
                  fontSize: 13,
                  marginBottom: 16,
                }}
              >
                <strong>Warning — currently in use:</strong>
                <ul style={{ marginTop: 6, paddingLeft: 18 }}>
                  {deleteTarget.usages.map((u, idx) => (
                    <li key={idx}>{u}</li>
                  ))}
                </ul>
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-secondary"
                style={{ padding: '8px 16px', fontSize: 13 }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.item.id}
                onClick={confirmDelete}
                style={{
                  padding: '8px 18px',
                  borderRadius: 999,
                  border: '1px solid rgba(239,68,68,0.5)',
                  background: 'rgba(239,68,68,0.85)',
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {busyId === deleteTarget.item.id ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
