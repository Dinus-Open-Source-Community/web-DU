import { describe, expect, it } from 'vitest'

import {
  createLessonContentBaseline,
  isLessonContentChanged,
} from './lesson-content-equality'
import { editableLessonToPayloadInput, editableLessonContentVariants } from './mappers'
import {
  resolveTextContentHtml,
  resolveVideoFields,
  switchLessonDeliveryType,
} from './switch-lesson-delivery-type'
import type { EditableLesson } from './types'

const baseLesson: EditableLesson = {
  id: 'lesson-1',
  uid: 'lesson-1',
  title: 'Lesson 1',
  order: 1,
  durationMinutes: 10,
  contentType: 'text',
  contentHtml: '<p>materi teks</p>',
  contentFormat: 'tiptap',
}

describe('switchLessonDeliveryType', () => {
  it('keeps the text content and format when switching to video and back', () => {
    const video = switchLessonDeliveryType(baseLesson, 'video')
    expect(video.contentType).toBe('video')
    expect(video.contentHtml).toBe('')
    expect(resolveTextContentHtml(video)).toBe('<p>materi teks</p>')

    const text = switchLessonDeliveryType(
      {
        ...video,
        contentHtml: '<p>deskripsi video</p>',
        contentFormat: 'html',
      },
      'text',
    )

    expect(text.contentType).toBe('text')
    expect(text.contentHtml).toBe('<p>materi teks</p>')
    expect(text.contentFormat).toBe('tiptap')
    expect(resolveVideoFields(text).descriptionHtml).toBe('<p>deskripsi video</p>')
    expect(text.contentDrafts?.videoDescriptionFormat).toBe('html')
  })

  it('restores each variant format independently', () => {
    const video = switchLessonDeliveryType(
      { ...baseLesson, contentFormat: 'html' },
      'video',
    )
    const text = switchLessonDeliveryType(video, 'text')

    expect(text.contentFormat).toBe('html')
    expect(text.contentDrafts?.videoDescriptionFormat).toBe('tiptap')
  })

  it('stays dirty when only the inactive variant changed', () => {
    const baseline = createLessonContentBaseline(baseLesson)
    const video = switchLessonDeliveryType(baseLesson, 'video')
    const editedVideo: EditableLesson = {
      ...video,
      contentHtml: '<p>deskripsi baru</p>',
      contentFormat: 'tiptap',
    }
    const backToText = switchLessonDeliveryType(editedVideo, 'text')

    expect(isLessonContentChanged(backToText, baseline)).toBe(true)
  })
})

describe('editableLessonContentVariants', () => {
  it('sends both variants so saving one type does not drop the other', () => {
    const lesson: EditableLesson = {
      ...baseLesson,
      contentType: 'video',
      contentHtml: '<p>deskripsi</p>',
      contentFormat: 'html',
      videoUrl: 'https://youtu.be/abc',
      contentDrafts: {
        textContentHtml: '<p>materi teks</p>',
        textContentFormat: 'tiptap',
      },
    }

    expect(editableLessonContentVariants(lesson)).toEqual({
      text: { contentHtml: '<p>materi teks</p>', contentFormat: 'tiptap' },
      video: {
        contentHtml: '<p>deskripsi</p>',
        contentFormat: 'html',
        videoUrl: 'https://youtu.be/abc',
      },
    })

    const payload = editableLessonToPayloadInput(lesson, 'module-1')
    expect(payload.contentVariants).toEqual(editableLessonContentVariants(lesson))
  })

  it('uses the explicit order index from the module position', () => {
    const payload = editableLessonToPayloadInput(
      { ...baseLesson, order: 2 },
      'module-1',
      1,
    )
    expect(payload.order_index).toBe(1)
  })
})
