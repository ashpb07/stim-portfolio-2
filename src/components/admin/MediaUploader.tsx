'use client'

import { useRef, useState } from 'react'
import type { MediaResourceType } from '@/db/schema'

const CHUNK_SIZE = 20 * 1024 * 1024 // 20 MB chunks for video uploads

export interface UploadedMediaRecord {
  id: string
  publicId: string
  secureUrl: string
  resourceType: MediaResourceType
  format: string
  bytes: number
  width: number | null
  height: number | null
  duration: number | null
  posterUrl: string | null
  altText: string
  caption: string | null
  captionsUrl: string | null
  folder: string
}

interface MediaUploaderProps {
  onUploaded: (record: UploadedMediaRecord) => void
  allowedTypes?: MediaResourceType[]
  compact?: boolean
}

function inferResourceType(file: File): MediaResourceType | null {
  if (file.type.startsWith('image/')) return 'image'
  if (file.type.startsWith('video/')) return 'video'
  if (
    file.type === 'text/vtt' ||
    file.type === 'application/x-subrip' ||
    file.name.endsWith('.vtt') ||
    file.name.endsWith('.srt')
  ) {
    return 'raw'
  }
  return null
}

function inferMimeType(file: File): string {
  if (file.type) return file.type
  if (file.name.endsWith('.vtt')) return 'text/vtt'
  if (file.name.endsWith('.srt')) return 'application/x-subrip'
  return 'application/octet-stream'
}

export default function MediaUploader({
  onUploaded,
  allowedTypes = ['image', 'video', 'raw'],
  compact = false,
}: MediaUploaderProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<{ abort: () => void } | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [altText, setAltText] = useState('')
  const [caption, setCaption] = useState('')
  const [progress, setProgress] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const uploadSingleXhr = (
    url: string,
    formData: FormData,
    headers: Record<string, string>,
    onProgress: (loaded: number, total: number) => void
  ): Promise<{ public_id: string }> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      abortRef.current = { abort: () => xhr.abort() }
      xhr.open('POST', url)
      for (const [k, v] of Object.entries(headers)) {
        xhr.setRequestHeader(k, v)
      }
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          onProgress(evt.loaded, evt.total)
        }
      }
      xhr.onabort = () => reject(new Error('Upload cancelled.'))
      xhr.onerror = () => reject(new Error('Network error during upload to Cloudinary.'))
      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText) as {
            public_id?: string
            error?: { message?: string }
          }
          if (xhr.status >= 200 && xhr.status < 300 && parsed.public_id) {
            resolve({ public_id: parsed.public_id })
            return
          }
          reject(new Error(parsed.error?.message || `Cloudinary rejected upload (${xhr.status}).`))
        } catch {
          reject(new Error(`Unexpected Cloudinary response (${xhr.status}).`))
        }
      }
      xhr.send(formData)
    })
  }

  const runUpload = async (fileToUpload: File) => {
    setError(null)
    setStatusMsg(null)
    const resourceType = inferResourceType(fileToUpload)
    if (!resourceType || !allowedTypes.includes(resourceType)) {
      setError('Unsupported file type. Allowed: JPG, PNG, WebP, AVIF, MP4, MOV, WebM, VTT/SRT.')
      return
    }

    const mimeType = inferMimeType(fileToUpload)
    setUploading(true)
    setProgress(0)

    try {
      const signRes = await fetch('/api/media/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resourceType,
          mimeType,
          bytes: fileToUpload.size,
        }),
      })

      const signJson = (await signRes.json()) as {
        error?: string
        cloudName?: string
        apiKey?: string
        timestamp?: number
        signature?: string
        folder?: string
        allowedFormats?: string
      }

      if (!signRes.ok || !signJson.signature || !signJson.cloudName || !signJson.apiKey) {
        throw new Error(signJson.error || 'Could not obtain upload signature.')
      }

      const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(signJson.cloudName)}/${resourceType}/upload`
      let uploadedPublicId = ''

      if (resourceType === 'video' && fileToUpload.size > CHUNK_SIZE) {
        const uniqueUploadId = `stim-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
        const totalSize = fileToUpload.size
        let start = 0

        while (start < totalSize) {
          const end = Math.min(start + CHUNK_SIZE, totalSize)
          const chunk = fileToUpload.slice(start, end)
          const fd = new FormData()
          fd.append('file', chunk, fileToUpload.name)
          fd.append('api_key', signJson.apiKey)
          fd.append('timestamp', String(signJson.timestamp))
          fd.append('signature', signJson.signature)
          fd.append('folder', signJson.folder || 'stim-portfolio')
          if (signJson.allowedFormats) {
            fd.append('allowed_formats', signJson.allowedFormats)
          }

          const chunkResult = await uploadSingleXhr(
            uploadUrl,
            fd,
            {
              'X-Unique-Upload-Id': uniqueUploadId,
              'Content-Range': `bytes ${start}-${end - 1}/${totalSize}`,
            },
            (loaded) => {
              const overall = Math.min(99, Math.round(((start + loaded) / totalSize) * 100))
              setProgress(overall)
            }
          )
          if (chunkResult.public_id) {
            uploadedPublicId = chunkResult.public_id
          }
          start = end
        }
      } else {
        const fd = new FormData()
        fd.append('file', fileToUpload)
        fd.append('api_key', signJson.apiKey)
        fd.append('timestamp', String(signJson.timestamp))
        fd.append('signature', signJson.signature)
        fd.append('folder', signJson.folder || 'stim-portfolio')
        if (signJson.allowedFormats) {
          fd.append('allowed_formats', signJson.allowedFormats)
        }

        const res = await uploadSingleXhr(uploadUrl, fd, {}, (loaded, total) => {
          setProgress(Math.min(99, Math.round((loaded / total) * 100)))
        })
        uploadedPublicId = res.public_id
      }

      setProgress(100)
      const completeRes = await fetch('/api/media/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          publicId: uploadedPublicId,
          resourceType,
          altText: altText.trim(),
          caption: caption.trim() || undefined,
        }),
      })

      const completeJson = (await completeRes.json()) as {
        media?: UploadedMediaRecord
        error?: string
      }

      if (!completeRes.ok || !completeJson.media) {
        throw new Error(completeJson.error || 'Server verification of uploaded file failed.')
      }

      onUploaded(completeJson.media)
      setSelectedFile(null)
      setAltText('')
      setCaption('')
      if (fileRef.current) fileRef.current.value = ''
      setStatusMsg('Upload verified and saved to Media Library.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.')
    } finally {
      abortRef.current = null
      setUploading(false)
    }
  }

  return (
    <div className="glass-dark" style={{ borderRadius: 16, padding: compact ? 16 : 24 }}>
      <h2 className="display" style={{ fontSize: compact ? '1.1rem' : '1.35rem', marginBottom: 8 }}>
        Upload Media
      </h2>
      <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 13, marginBottom: 16 }}>
        Images: JPG, PNG, WebP, AVIF up to 10 MB. Videos: MP4, MOV, WebM up to 100 MB (chunked).
      </p>

      <div style={{ display: 'grid', gap: 12 }}>
        <div>
          <label
            htmlFor="media-file-input"
            className="label"
            style={{ display: 'block', marginBottom: 6 }}
          >
            Select File
          </label>
          <input
            ref={fileRef}
            id="media-file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/quicktime,video/webm,.vtt,.srt"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null
              setSelectedFile(f)
              setError(null)
              setStatusMsg(null)
            }}
            style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
          />
        </div>

        <div className="contact-row">
          <div>
            <label
              htmlFor="media-alt"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Alt Text
            </label>
            <input
              id="media-alt"
              type="text"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="Describe the image or video"
              className="c-input"
            />
          </div>
          <div>
            <label
              htmlFor="media-caption"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Caption (optional)
            </label>
            <input
              id="media-caption"
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Optional caption"
              className="c-input"
            />
          </div>
        </div>

        {uploading && (
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 12,
                marginBottom: 6,
              }}
            >
              <span>Uploading…</span>
              <span>{progress}%</span>
            </div>
            <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.1)' }}>
              <div
                style={{
                  width: `${progress}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'var(--accent)',
                  transition: 'width 0.15s',
                }}
              />
            </div>
          </div>
        )}

        {error && (
          <p role="alert" style={{ color: '#fca5a5', fontSize: 13 }}>
            {error}
          </p>
        )}
        {statusMsg && (
          <p role="status" style={{ color: '#86efac', fontSize: 13 }}>
            {statusMsg}
          </p>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={!selectedFile || uploading}
            onClick={() => selectedFile && runUpload(selectedFile)}
            className="btn-primary"
            style={{ padding: '10px 20px', fontSize: 13 }}
          >
            {uploading
              ? 'Uploading…'
              : error && selectedFile
                ? 'Retry Upload'
                : 'Upload to Cloudinary'}
          </button>

          {uploading && (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="btn-secondary"
              style={{ padding: '10px 18px', fontSize: 13 }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
