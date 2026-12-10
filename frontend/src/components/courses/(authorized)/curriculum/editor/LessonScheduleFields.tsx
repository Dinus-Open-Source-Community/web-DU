import {
  getLessonScheduleValidationError,
  normalizeLessonScheduleIso,
} from '@/lib/course-edit/datetime-local'
import { editLayout } from '@/lib/course-edit/edit-layout'
import { getLessonKey } from '@/lib/course-edit/mappers'
import type { EditableLesson } from '@/lib/course-edit/types'
import { cn } from '@/lib/utils'

import { DateTimePicker } from './DateTimePicker'

type LessonScheduleFieldsProps = {
  lesson: EditableLesson
  onPatchLesson: (
    lessonId: string,
    updater: (lesson: EditableLesson) => EditableLesson,
  ) => void
}

export function LessonScheduleFields({
  lesson,
  onPatchLesson,
}: LessonScheduleFieldsProps) {
  const lessonKey = getLessonKey(lesson)
  const startIso = normalizeLessonScheduleIso(lesson.start_time)
  const endIso = normalizeLessonScheduleIso(lesson.end_time)
  const hasSchedule = Boolean(startIso || endIso)
  const error = getLessonScheduleValidationError(startIso, endIso)
  const errorId = `lesson-schedule-error-${lessonKey}`

  const patchSchedule = (field: 'start_time' | 'end_time', iso: string) => {
    onPatchLesson(lessonKey, (current) => ({
      ...current,
      [field]: iso,
    }))
  }

  const clearSchedule = () => {
    onPatchLesson(lessonKey, (current) => ({
      ...current,
      start_time: '',
      end_time: '',
    }))
  }

  return (
    <section
      className={cn(editLayout.surfaceMuted, 'min-w-0')}
      aria-label="Jadwal sesi"
    >
      <div className="flex min-h-4 items-center justify-between gap-3">
        <p className={editLayout.fieldLabel}>Jadwal sesi</p>
        {hasSchedule ? (
          <button
            type="button"
            onClick={clearSchedule}
            className="text-xs font-medium text-ink-500 transition-colors hover:text-destructive"
          >
            Kosongkan
          </button>
        ) : null}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <label
            htmlFor={`${errorId}-start`}
            className="text-xs font-medium text-ink-700"
          >
            Mulai
          </label>
          <DateTimePicker
            id={`${errorId}-start`}
            mode="wall-clock"
            dateFormat="d MMM yyyy"
            value={startIso}
            onChange={(iso) => patchSchedule('start_time', iso)}
            invalid={Boolean(error)}
            describedBy={error ? errorId : undefined}
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <label
            htmlFor={`${errorId}-end`}
            className="text-xs font-medium text-ink-700"
          >
            Selesai
          </label>
          <DateTimePicker
            id={`${errorId}-end`}
            mode="wall-clock"
            dateFormat="d MMM yyyy"
            value={endIso}
            onChange={(iso) => patchSchedule('end_time', iso)}
            invalid={Boolean(error)}
            describedBy={error ? errorId : undefined}
          />
        </div>
      </div>

      {error ? (
        <p id={errorId} className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  )
}
