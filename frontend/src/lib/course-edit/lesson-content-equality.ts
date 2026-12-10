import type { RichTextContentFormat } from '@/lib/types/rich-text'
import { normalizeLessonScheduleIso } from './datetime-local'
import type { EditableLesson } from './types'

export type LessonContentBaseline = {
  title: string
  contentType: string
  textHtml: string
  textFormat: RichTextContentFormat
  videoHtml: string
  videoFormat: RichTextContentFormat
  videoUrl: string
  status: string
  startTime: string
  endTime: string
}

export type AssignmentBaseline = {
  hasHomework: boolean
  homeworkTitle: string
  homeworkType: 'text' | 'quiz'
  homeworkDescriptionHtml: string
  homeworkQuizJson: string
  homeworkRulesJson: string
}

function normalizeWhitespaceOutsidePre(html: string): string {
  return html
    .split(/(<pre\b[\s\S]*?<\/pre>)/gi)
    .map((part) =>
      /^<pre\b/i.test(part)
        ? part
        : part.replace(/\s+/g, ' ').replace(/>\s+</g, '><'),
    )
    .join('')
    .trim()
}

export function normalizeRichText(html?: string | null): string {
  if (!html) return ''
  const trimmed = html.trim()
  if (
    trimmed === '<p></p>' ||
    trimmed === '<p><br></p>' ||
    trimmed === '<p><br/></p>' ||
    trimmed === '<p> </p>' ||
    trimmed === '<p><br class="ProseMirror-trailingBreak"></p>'
  ) {
    return ''
  }

  if (typeof document !== 'undefined') {
    const div = document.createElement('div')
    div.innerHTML = trimmed

    // Unwrap <p> inside <li> when it's the only block child
    div.querySelectorAll('li > p:only-child').forEach((p) => {
      p.replaceWith(...Array.from(p.childNodes))
    })

    // Standardize bold/italic tags
    div.querySelectorAll('b').forEach((b) => {
      const strong = document.createElement('strong')
      strong.innerHTML = b.innerHTML
      b.replaceWith(strong)
    })
    div.querySelectorAll('i').forEach((i) => {
      const em = document.createElement('em')
      em.innerHTML = i.innerHTML
      i.replaceWith(em)
    })

    // Remove ProseMirror specific elements / classes
    div.querySelectorAll('.ProseMirror-trailingBreak').forEach((br) => br.remove())

    // Remove empty paragraphs
    div.querySelectorAll('p').forEach((p) => {
      if (!p.textContent?.trim() && !p.querySelector('img, video, iframe, br')) {
        p.remove()
      }
    })

    return normalizeWhitespaceOutsidePre(div.innerHTML)
  }

  // Fallback regex normalization if document is not available
  return normalizeWhitespaceOutsidePre(
    trimmed
      .replace(/<li><p>(.*?)<\/p><\/li>/gi, '<li>$1</li>')
      .replace(/<b>(.*?)<\/b>/gi, '<strong>$1</strong>')
      .replace(/<i>(.*?)<\/i>/gi, '<em>$1</em>')
      .replace(/<p>\s*<\/p>/g, '')
      .replace(/<p><br\s*\/?>\s*<\/p>/g, ''),
  )
}

type LessonContentVariantSnapshot = Omit<
  LessonContentBaseline,
  'title' | 'contentType' | 'status' | 'startTime' | 'endTime'
>

function lessonScheduleSnapshot(lesson: EditableLesson) {
  return {
    startTime: normalizeLessonScheduleIso(lesson.start_time),
    endTime: normalizeLessonScheduleIso(lesson.end_time),
  }
}

function lessonContentVariantSnapshot(
  lesson: EditableLesson,
): LessonContentVariantSnapshot {
  const isText = lesson.contentType === 'text'
  const drafts = lesson.contentDrafts

  return {
    textHtml: normalizeRichText(
      isText ? lesson.contentHtml : drafts?.textContentHtml,
    ),
    textFormat: isText
      ? lesson.contentFormat ?? 'tiptap'
      : drafts?.textContentFormat ?? 'tiptap',
    videoHtml: normalizeRichText(
      isText ? drafts?.videoDescriptionHtml : lesson.contentHtml,
    ),
    videoFormat: isText
      ? drafts?.videoDescriptionFormat ?? 'tiptap'
      : lesson.contentFormat ?? 'tiptap',
    videoUrl: (isText ? drafts?.videoUrl : lesson.videoUrl) ?? '',
  }
}

export function createLessonContentBaseline(
  lesson: EditableLesson,
): LessonContentBaseline {
  return {
    title: lesson.title.trim(),
    contentType: lesson.contentType,
    ...lessonContentVariantSnapshot(lesson),
    status: lesson.status ?? 'DRAFT',
    ...lessonScheduleSnapshot(lesson),
  }
}

export function isLessonContentEqual(
  a: EditableLesson,
  b: EditableLesson,
): boolean {
  if (a === b) return true
  if (a.title.trim() !== b.title.trim()) return false
  if (a.contentType !== b.contentType) return false

  const snapshotA = lessonContentVariantSnapshot(a)
  const snapshotB = lessonContentVariantSnapshot(b)
  const scheduleA = lessonScheduleSnapshot(a)
  const scheduleB = lessonScheduleSnapshot(b)

  return (
    snapshotA.textHtml === snapshotB.textHtml &&
    snapshotA.textFormat === snapshotB.textFormat &&
    snapshotA.videoHtml === snapshotB.videoHtml &&
    snapshotA.videoFormat === snapshotB.videoFormat &&
    snapshotA.videoUrl.trim() === snapshotB.videoUrl.trim() &&
    (a.status ?? 'DRAFT') === (b.status ?? 'DRAFT') &&
    scheduleA.startTime === scheduleB.startTime &&
    scheduleA.endTime === scheduleB.endTime
  )
}

export function isLessonContentChanged(
  current: EditableLesson,
  baseline?: LessonContentBaseline | null,
): boolean {
  if (!baseline) return false
  if (current.title.trim() !== baseline.title) return true
  if (current.contentType !== baseline.contentType) return true

  const snapshot = lessonContentVariantSnapshot(current)
  const schedule = lessonScheduleSnapshot(current)

  return (
    snapshot.textHtml !== baseline.textHtml ||
    snapshot.textFormat !== baseline.textFormat ||
    snapshot.videoHtml !== baseline.videoHtml ||
    snapshot.videoFormat !== baseline.videoFormat ||
    snapshot.videoUrl.trim() !== baseline.videoUrl.trim() ||
    (current.status ?? 'DRAFT') !== baseline.status ||
    schedule.startTime !== baseline.startTime ||
    schedule.endTime !== baseline.endTime
  )
}

export function normalizeHomeworkRules(rules?: EditableLesson['homeworkRules'] | null): string {
  if (!rules) return ''
  return JSON.stringify({
    allowFileSubmission: Boolean(rules.allowFileSubmission),
    allowPlainTextSubmission: Boolean(rules.allowPlainTextSubmission),
    allowRichTextSubmission: Boolean(rules.allowRichTextSubmission),
    requireFileDescription: Boolean(rules.requireFileDescription),
    deadlineAt: rules.deadlineAt ?? '',
    status: rules.status ?? 'DRAFT',
    autoCloseAfterDeadline: Boolean(rules.autoCloseAfterDeadline),
    allowResubmit: Boolean(rules.allowResubmit),
    maxResubmitCount: rules.maxResubmitCount ?? null,
    instructionAttachments: (rules.instructionAttachments ?? []).map((att) => ({
      name: att.name ?? '',
      url: att.url ?? '',
    })),
  })
}

export function normalizeQuiz(quiz?: EditableLesson['homeworkQuiz'] | null): string {
  if (!quiz?.questions || quiz.questions.length === 0) return ''
  return JSON.stringify({
    passingScore: quiz.passingScore ?? 70,
    questions: quiz.questions.map((q) => ({
      id: q.id,
      prompt: normalizeRichText(typeof q.prompt === 'string' ? q.prompt : q.prompt?.contentHtml),
      explanation: q.explanation ?? '',
      options: (q.options ?? []).map((o) => ({
        id: o.id,
        label: o.label ?? '',
      })),
      correctOptionId: q.correctOptionId,
    })),
  })
}

export function createAssignmentBaseline(
  lesson: EditableLesson,
): AssignmentBaseline {
  return {
    hasHomework: Boolean(lesson.hasHomework),
    homeworkTitle: (lesson.homeworkTitle ?? '').trim(),
    homeworkType: lesson.homeworkType ?? 'text',
    homeworkDescriptionHtml: normalizeRichText(lesson.homeworkDescriptionHtml),
    homeworkQuizJson: normalizeQuiz(lesson.homeworkQuiz),
    homeworkRulesJson: normalizeHomeworkRules(lesson.homeworkRules),
  }
}

export function isAssignmentEqual(
  a: EditableLesson,
  b: EditableLesson,
): boolean {
  if (a === b) return true
  if (Boolean(a.hasHomework) !== Boolean(b.hasHomework)) return false
  if ((a.homeworkTitle ?? '') !== (b.homeworkTitle ?? '')) return false
  if ((a.homeworkType ?? 'text') !== (b.homeworkType ?? 'text')) return false

  const descA = normalizeRichText(a.homeworkDescriptionHtml)
  const descB = normalizeRichText(b.homeworkDescriptionHtml)
  if (descA !== descB) return false

  if (normalizeQuiz(a.homeworkQuiz) !== normalizeQuiz(b.homeworkQuiz)) return false
  if (normalizeHomeworkRules(a.homeworkRules) !== normalizeHomeworkRules(b.homeworkRules)) return false

  return true
}

export function isAssignmentChanged(
  current: EditableLesson,
  baseline?: AssignmentBaseline | null,
): boolean {
  if (!baseline) return false
  if (Boolean(current.hasHomework) !== baseline.hasHomework) return true
  if ((current.homeworkTitle ?? '').trim() !== baseline.homeworkTitle) return true
  if ((current.homeworkType ?? 'text') !== baseline.homeworkType) return true

  const currentDesc = normalizeRichText(current.homeworkDescriptionHtml)
  if (currentDesc !== baseline.homeworkDescriptionHtml) return true

  if (normalizeQuiz(current.homeworkQuiz) !== baseline.homeworkQuizJson) return true
  if (normalizeHomeworkRules(current.homeworkRules) !== baseline.homeworkRulesJson) return true

  return false
}
