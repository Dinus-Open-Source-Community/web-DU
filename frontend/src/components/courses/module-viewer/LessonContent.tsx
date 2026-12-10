import { DataEmptyState } from '@/components/shared/DataEmptyState'
import { EmptyState } from '@/components/shared/EmptyState'
import { SafeEmbedFrame } from '@/components/shared/SafeEmbedFrame'
import { SanitizedHtml } from '@/components/shared/SanitizedHtml'
import { useProtectedFile } from '@/hooks/files/use-protected-file'
import type { LessonDetailItem } from '@/lib/types/course'
import { parseLessonContent } from '@/lib/rich-text'
import { isResolvableProtectedFileReference } from '@/lib/files/parse-protected-file-reference'
import { normalizeStorageFileReference } from '@/lib/files/storage-url'
import { resolveSafeEmbedUrl, resolveSafeExternalHref } from '@/lib/security/safe-external-url'
import { cn } from '@/lib/utils'
import { LESSON_ACCESS_COPY, type LessonAccessState } from '@/lib/course-module-viewer/lesson-access-state'
import type { PlayfulEmptyVariant } from '@/components/playful/PublicLottieIllustration'
import { LessonContentSkeleton } from './LessonViewerSkeleton'

import { type LessonThemeMode } from '@/lib/course-module-viewer/lesson-viewer-utils'

type LessonContentProps = {
  lesson: LessonDetailItem | null
  theme: LessonThemeMode
  isLoading?: boolean
  loadingType?: LessonDetailItem['content_type']
  accessState?: LessonAccessState
}

export function LessonContent({ lesson, theme, isLoading = false, loadingType, accessState = 'missing' }: LessonContentProps) {
  if (isLoading) {
    return <LessonContentSkeleton theme={theme} type={lesson?.content_type ?? loadingType} />
  }

  const isDark = theme === 'dark'
  const resolvedContent = lesson ? parseLessonContent(lesson.content) : null
  const hasRenderableContent = Boolean(resolvedContent?.contentHtml?.trim())
  const unavailableCopy =
    !lesson && accessState !== 'available' ? LESSON_ACCESS_COPY[accessState] : null
  const accessVariant: PlayfulEmptyVariant =
    accessState === 'draft'
      ? 'lesson_draft'
      : accessState === 'closed'
        ? 'lesson_closed'
        : accessState === 'missing'
          ? 'lesson_missing'
          : 'nothing'

  return (
    <main className="min-h-dvh px-4 pb-24 pt-20 transition-[padding] duration-200 sm:px-6 sm:pb-28 sm:pt-24 md:px-8 lg:px-10 lg:pt-26">
      <div className="mx-auto flex w-full max-w-7xl justify-center">
        <article className="w-full max-w-[920px]">
          <div className={cn('lesson-reader', isDark ? 'lesson-reader--dark text-zinc-200' : 'lesson-reader--light text-ink-700')}>
            {lesson ? (
              <>
                {lesson.content_type === 'text' &&
                  (hasRenderableContent ? (
                    <LessonRichContent html={resolvedContent!.contentHtml} format={resolvedContent!.contentFormat} />
                  ) : (
                    <EmptyState title="Konten lesson belum tersedia" />
                  ))}

                {lesson.content_type === 'video' && (
                  <div className="space-y-7">
                    <LessonVideo lesson={lesson} theme={theme} />

                    {hasRenderableContent && (
                      <LessonRichContent html={resolvedContent!.contentHtml} format={resolvedContent!.contentFormat} />
                    )}
                  </div>
                )}
              </>
            ) : (
              <DataEmptyState
                variant={accessVariant}
                title={unavailableCopy?.title ?? 'Materi tidak ditemukan'}
                description={unavailableCopy?.description ?? 'Materi ini tidak tersedia atau sudah dihapus.'}
                className="min-h-[60vh]"
              />
            )}
          </div>
        </article>
      </div>
    </main>
  )
}

function LessonRichContent({
  html,
  format,
}: {
  html: string
  format: 'tiptap' | 'html'
}) {
  if (format === 'html') {
    return <SanitizedHtml html={html} className="lesson-html-raw" />
  }

  return (
    <div className="tiptap-editor-root tiptap-preview">
      <SanitizedHtml html={html} className="ProseMirror" />
    </div>
  )
}

function LessonVideo({ lesson, theme }: { lesson: LessonDetailItem; theme: LessonThemeMode }) {
  const rawVideoUrl = lesson.video_url?.trim() ?? ''
  const videoUrl =
    normalizeStorageFileReference(rawVideoUrl) ?? rawVideoUrl
  const protectedVideo = useProtectedFile(videoUrl)
  const directVideoSrc =
    protectedVideo.displayUrl ??
    (videoUrl && !isResolvableProtectedFileReference(videoUrl) ? videoUrl : null)
  const frameClassName = cn('mx-auto w-full max-w-[920px] overflow-hidden rounded-lg border bg-black', theme === 'dark' ? 'border-zinc-800' : 'border-line-light')

  if (!videoUrl) {
    return <EmptyState title="Video tidak ditemukan" />
  }

  if (resolveSafeEmbedUrl(videoUrl)) {
    return (
      <div className={frameClassName}>
        <div className="relative aspect-video w-full">
          <SafeEmbedFrame embedUrl={videoUrl} title={lesson.title} className="absolute inset-0" />
        </div>
      </div>
    )
  }

  if (
    directVideoSrc &&
    (directVideoSrc.startsWith('blob:') || resolveSafeExternalHref(directVideoSrc))
  ) {
    return (
      <video controls className={frameClassName}>
        <source src={directVideoSrc} />
      </video>
    )
  }

  if (protectedVideo.isLoading) {
    return (
      <div className={cn(frameClassName, 'flex aspect-video items-center justify-center text-sm text-zinc-300')}>
        Memuat video...
      </div>
    )
  }

  return <EmptyState title="Video tidak ditemukan" />
}
