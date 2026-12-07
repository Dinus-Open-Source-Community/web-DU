'use client'

import type { Editor } from '@tiptap/core'
import { useTiptapState } from '@tiptap/react'
import { AlignCenter, AlignJustify, AlignLeft, AlignRight } from 'lucide-react'

import { selectTiptapToolbarState } from '@/lib/tiptap-toolbar-state'
import { setTiptapAlignment } from '@/lib/tiptap-alignment'

import {
  ToolbarGroup,
  ToolbarIconButton,
  type ToolbarControlSize,
} from './toolbar-primitives'

const ALIGNMENTS = [
  { value: 'left', label: 'Rata kiri', Icon: AlignLeft, activeKey: 'isAlignLeft' },
  { value: 'center', label: 'Rata tengah', Icon: AlignCenter, activeKey: 'isAlignCenter' },
  { value: 'right', label: 'Rata kanan', Icon: AlignRight, activeKey: 'isAlignRight' },
  { value: 'justify', label: 'Rata kiri-kanan', Icon: AlignJustify, activeKey: 'isAlignJustify' },
] as const

type TipTapAlignmentControlsProps = {
  editor: Editor
  size?: ToolbarControlSize
}

export function TipTapAlignmentControls({
  editor,
  size = 'compact',
}: TipTapAlignmentControlsProps) {
  const toolbar = useTiptapState(selectTiptapToolbarState)

  return (
    <ToolbarGroup>
      {ALIGNMENTS.map(({ value, label, Icon, activeKey }) => (
        <ToolbarIconButton
          key={value}
          label={label}
          active={toolbar[activeKey]}
          actionOnMouseDown
          size={size}
          onClick={() => setTiptapAlignment(editor, value)}
        >
          <Icon className="size-3.5" />
        </ToolbarIconButton>
      ))}
    </ToolbarGroup>
  )
}
