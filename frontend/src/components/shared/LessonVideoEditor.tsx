import { useEffect, useMemo, useState } from 'react'
import { Film } from 'lucide-react'

import { SafeEmbedFrame } from '@/components/shared/SafeEmbedFrame'
import { TiptapEditor } from '@/components/shared/TipTapEditor'
import { RequiredMark } from '@/components/ui/label'
import { resolveActionError } from '@/lib/Message'
import {
  getYoutubeEmbedUrl,
  isYoutubeLiveUrl,
  normalizeYoutubeWatchUrl,
} from '@/lib/tiptap-media'
import { validateYoutubeLessonUrl } from '@/services/lessons'

type LessonVideoEditorProps = {
  videoUrl: string
  description: string
  onVideoUrlChange: (url: string) => void
  onDescriptionChange: (html: string) => void
}

function coerceTiptapInitialContent(html: string): string {
  const trimmed = html.trim()
  if (!trimmed) return '<p></p>'
  if (/<[a-z][\s\S]*>/i.test(trimmed)) return trimmed
  const escaped = trimmed
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  return `<p>${escaped}</p>`
}

export function LessonVideoEditor({
  videoUrl,
  description,
  onVideoUrlChange,
  onDescriptionChange,
}: LessonVideoEditorProps) {
  const [localUrl, setLocalUrl] = useState(videoUrl)
  const [remoteError, setRemoteError] = useState<string | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  const isLive = isYoutubeLiveUrl(localUrl)
  const hasSafeEmbed = Boolean(localUrl.trim() && getYoutubeEmbedUrl(localUrl))
  const descriptionInitial = useMemo(
    () => coerceTiptapInitialContent(description),
    [description],
  )

  useEffect(() => {
    setLocalUrl(videoUrl)
  }, [videoUrl])

  const handleBlur = async () => {
    const normalized = normalizeYoutubeWatchUrl(localUrl) ?? localUrl.trim()
    if (normalized !== videoUrl.trim()) {
      onVideoUrlChange(normalized)
    }

    setRemoteError(null)
    if (!normalized || isYoutubeLiveUrl(normalized) || !getYoutubeEmbedUrl(normalized)) {
      return
    }

    setIsChecking(true)
    try {
      await validateYoutubeLessonUrl(normalized)
    } catch (err) {
      setRemoteError(resolveActionError(err, 'URL video tidak valid'))
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-xs font-semibold text-ink-600">
          URL Video (YouTube)
          <RequiredMark />
        </label>
        <input
          type="url"
          value={localUrl}
          onChange={(e) => {
            setLocalUrl(e.target.value)
            setRemoteError(null)
          }}
          onBlur={() => void handleBlur()}
          placeholder="https://www.youtube.com/watch?v=..."
          className="w-full rounded-xl border-2 border-ink-900/10 bg-paper-white px-3 py-2.5 text-sm text-ink-800 placeholder:text-ink-400 focus:border-brand-blue/40 focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
        />
        {isChecking ? (
          <p className="text-xs text-ink-500">Memeriksa video…</p>
        ) : remoteError ? (
          <p className="text-xs text-destructive" role="alert">{remoteError}</p>
        ) : null}
      </div>

      {hasSafeEmbed ? (
        <div className="overflow-hidden rounded-xl border-2 border-ink-900/10">
          <div className="relative aspect-video w-full">
            <SafeEmbedFrame embedUrl={localUrl} title="Video preview" className="absolute inset-0" />
          </div>
        </div>
      ) : localUrl ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700">
          <Film className="size-4 shrink-0" />
          {isLive
            ? 'Video live YouTube tidak didukung. Gunakan rekaman video biasa.'
            : 'URL tidak dikenali. Pastikan URL dari YouTube (watch, youtu.be, Shorts, atau embed).'}
        </div>
      ) : null}

      <div className="space-y-2">
        <p className="text-xs font-semibold text-ink-600">Deskripsi (opsional)</p>
        <TiptapEditor
          variant="compact"
          initialContent={descriptionInitial}
          onChange={onDescriptionChange}
          placeholder="Tambahkan ringkasan, poin penting, atau materi pendukung untuk video ini…"
        />
      </div>
    </div>
  )
}
