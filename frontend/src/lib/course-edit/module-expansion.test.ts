import { describe, expect, it } from 'vitest'

import {
  isModuleExpanded,
  resolveExpandedModuleId,
} from './module-expansion'

describe('resolveExpandedModuleId', () => {
  it('keeps the active module open and opens another target', () => {
    expect(resolveExpandedModuleId('module-b', 'module-a', 'module-a')).toBe(
      'module-b',
    )
  })

  it('replaces the previous target when another module is opened', () => {
    expect(resolveExpandedModuleId('module-c', 'module-a', 'module-b')).toBe(
      'module-c',
    )
  })

  it('closes a target when it is opened again', () => {
    expect(resolveExpandedModuleId('module-b', 'module-a', 'module-b')).toBe(
      null,
    )
  })

  it('never closes the active module', () => {
    expect(resolveExpandedModuleId('module-a', 'module-a', null)).toBe(
      'module-a',
    )
    expect(resolveExpandedModuleId('module-a', 'module-a', 'module-b')).toBe(
      'module-a',
    )
  })
})

describe('isModuleExpanded', () => {
  it('shows both the active module and the target', () => {
    expect(isModuleExpanded('module-a', 'module-a', 'module-b')).toBe(true)
    expect(isModuleExpanded('module-b', 'module-a', 'module-b')).toBe(true)
    expect(isModuleExpanded('module-c', 'module-a', 'module-b')).toBe(false)
  })
})
