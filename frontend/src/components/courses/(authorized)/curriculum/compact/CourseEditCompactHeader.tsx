import { useEffect, useState } from 'react'
import { ChevronLeft, Pencil } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { editLayout } from '@/lib/course-edit/edit-layout'
import { LessonTitleRenameField } from '@/components/courses/(authorized)/curriculum/editor/LessonTitleRenameField'

type CourseEditCompactHeaderProps = {
  lessonId: string
  lessonTitle: string
  moduleLabel?: string
  onBackToOutline: () => void
  onRenameLesson: (lessonId: string, title: string) => void | Promise<void>
}

export function CourseEditCompactHeader({
  lessonId,
  lessonTitle,
  moduleLabel,
  onBackToOutline,
  onRenameLesson,
}: CourseEditCompactHeaderProps) {
  const [isRenaming, setIsRenaming] = useState(false)

  // Reset hanya saat pindah lesson: judul berubah mengikuti ketikan pengguna.
  useEffect(() => {
    setIsRenaming(false)
  }, [lessonId])

  const handleTitleChange = (title: string) => {
    onRenameLesson(lessonId, title)
  }

  return (
    <header className={editLayout.stickyHeader}>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={`${editLayout.control} -ml-2 shrink-0 gap-1 px-2 text-ink-700`}
          onClick={onBackToOutline}
        >
          <ChevronLeft className="size-4" aria-hidden />
          Kurikulum
        </Button>
      </div>

      <div className="mt-2 flex min-w-0 items-start gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          {moduleLabel && <p className={editLayout.fieldLabel}>{moduleLabel}</p>}

          {isRenaming ? (
            <LessonTitleRenameField
              lessonId={lessonId}
              title={lessonTitle}
              compact
              onTitleChange={handleTitleChange}
              onDismiss={() => setIsRenaming(false)}
            />
          ) : (
            <h2 className={`truncate ${editLayout.sectionTitle}`}>{lessonTitle}</h2>
          )}
        </div>

        {!isRenaming && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={`${editLayout.iconButton} shrink-0 text-ink-600`}
            aria-label="Ubah nama lesson"
            onClick={() => setIsRenaming(true)}
          >
            <Pencil className="size-4" aria-hidden />
          </Button>
        )}
      </div>
    </header>
  )
}
