import { useState, type KeyboardEvent } from 'react'

import { cn } from '@/lib/utils'

import { editLayout } from '@/lib/course-edit/edit-layout'

type LessonTitleRenameFieldProps = {
  lessonId: string
  title: string
  onTitleChange: (title: string) => void
  onDismiss: () => void
  className?: string
  compact?: boolean
}

export function LessonTitleRenameField({
  lessonId,
  title,
  onTitleChange,
  onDismiss,
  className,
  compact = false,
}: LessonTitleRenameFieldProps) {
  // Judul saat mode ubah nama dibuka. Escape atau judul kosong memulihkannya.
  const [initialTitle] = useState(title)

  const handleDismiss = () => {
    if (!title.trim()) onTitleChange(initialTitle)
    onDismiss()
  }

  const handleTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      handleDismiss()
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      onTitleChange(initialTitle)
      onDismiss()
    }
  }

  return (
    <div
      className={cn(
        'flex min-w-0 items-center overflow-hidden border-2 border-ink-900/10 bg-paper-white',
        editLayout.control,
        'focus-within:border-primary/30 focus-within:ring-2 focus-within:ring-primary/20',
        className,
      )}
    >
      <label htmlFor={`lesson-title-${lessonId}`} className="sr-only">
        Nama lesson
      </label>
      <input
        id={`lesson-title-${lessonId}`}
        autoFocus
        value={title}
        onChange={(event) => onTitleChange(event.target.value)}
        onKeyDown={handleTitleKeyDown}
        onBlur={handleDismiss}
        className={cn(
          'min-w-0 flex-1 border-0 bg-transparent px-3 font-semibold text-ink-900 outline-none',
          compact ? 'py-2 text-base' : 'py-2.5 text-lg sm:text-xl',
        )}
      />
    </div>
  )
}
