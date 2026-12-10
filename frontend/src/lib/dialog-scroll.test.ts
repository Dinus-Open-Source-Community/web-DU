import { describe, expect, it } from 'vitest'

import { findDialogScrollContainer } from './dialog-scroll'

function mountDialog() {
  const dialog = document.createElement('div')
  dialog.setAttribute('data-slot', 'dialog-content')
  const body = document.createElement('p')
  dialog.appendChild(body)
  document.body.appendChild(dialog)
  return { dialog, body }
}

function makeScrollable(element: HTMLElement) {
  element.style.overflowY = 'auto'
  Object.defineProperty(element, 'scrollHeight', { value: 800, configurable: true })
  Object.defineProperty(element, 'clientHeight', { value: 400, configurable: true })
}

describe('findDialogScrollContainer', () => {
  it('detects the dialog content itself as the scroll container', () => {
    const { dialog, body } = mountDialog()
    makeScrollable(dialog)

    expect(findDialogScrollContainer(body)).toBe(dialog)
  })

  it('ignores dialog content that does not overflow', () => {
    const { body } = mountDialog()

    expect(findDialogScrollContainer(body)).toBeNull()
  })
})
