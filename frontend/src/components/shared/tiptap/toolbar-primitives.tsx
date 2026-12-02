import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { TiptapEditorTheme } from '@/lib/types/rich-text'
import { cn } from '@/lib/utils'

export type ToolbarControlSize = 'default' | 'compact' | 'bubble'

export function ToolbarShell({
  children,
  className,
}: {
  children: ReactNode
  className?: string
  theme?: TiptapEditorTheme
}) {
  return (
    <div
      role="toolbar"
      aria-label="Toolbar editor"
      className={cn(
        // 4.5rem = 4rem sticky navbar + 0.5rem breathing room; dialog scroll
        // containers override the variable to 0 so the toolbar sticks to their
        // own top edge. The pseudo-element fills that 0.5rem gap with the same
        // surface, so scrolled content never peeks between navbar and toolbar.
        'sticky top-[var(--tiptap-toolbar-top,4.5rem)] z-10 border-b border-border bg-card/95 backdrop-blur-sm',
        'before:pointer-events-none before:absolute before:inset-x-0 before:-top-2 before:h-2 before:bg-card/95 before:backdrop-blur-sm',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function ToolbarDivider({
  dense,
}: {
  dense?: boolean
  theme?: TiptapEditorTheme
}) {
  return (
    <span
      className={cn('w-px shrink-0 bg-border', dense ? 'mx-0.5 h-4' : 'mx-1 h-6')}
      aria-hidden
    />
  )
}

export function ToolbarGroup({
  children,
  surface,
}: {
  children: ReactNode
  surface?: boolean
  theme?: TiptapEditorTheme
}) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center gap-0.5',
        surface && 'rounded-full bg-muted p-0.5 ring-1 ring-border',
      )}
    >
      {children}
    </div>
  )
}

export function ToolbarRow({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={cn('flex items-center px-3', className)}>{children}</div>
}

type ToolbarIconButtonProps = {
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  /** Run the action on mouse down so the editor keeps its text selection. */
  actionOnMouseDown?: boolean
  children: ReactNode
  size?: ToolbarControlSize
  theme?: TiptapEditorTheme
}

export function ToolbarIconButton({
  label,
  active,
  disabled,
  onClick,
  actionOnMouseDown = false,
  children,
  size = 'default',
}: ToolbarIconButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(event) => {
        event.preventDefault()
        if (actionOnMouseDown) onClick()
      }}
      onClick={() => {
        if (!actionOnMouseDown) onClick()
      }}
      className={cn(
        'shrink-0 rounded-full p-0 shadow-none transition-colors outline-none active:scale-[0.97] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30',
        size === 'bubble' && 'size-8',
        size === 'compact' && 'size-8',
        size === 'default' && 'size-9',
        active
          ? 'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      {children}
    </Button>
  )
}

type ToolbarMenuButtonProps = Omit<ComponentPropsWithoutRef<typeof Button>, 'children' | 'size'> & {
  label: string
  icon: ReactNode
  showChevron?: boolean
  controlSize?: ToolbarControlSize
  theme?: TiptapEditorTheme
}

export function ToolbarMenuButton({
  label,
  icon,
  showChevron = true,
  controlSize = 'default',
  className,
  ...props
}: ToolbarMenuButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={label}
      onMouseDown={(event) => event.preventDefault()}
      className={cn(
        'shrink-0 gap-1.5 rounded-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-[state=open]:bg-muted data-[state=open]:text-foreground',
        controlSize === 'compact' && 'h-8 px-2.5 text-xs',
        controlSize === 'default' && 'h-9 px-3 text-sm',
        className,
      )}
      {...props}
    >
      {icon}
      <span>{label}</span>
      {showChevron ? <ChevronDown className="size-3.5 shrink-0 opacity-50" aria-hidden /> : null}
    </Button>
  )
}

export function toolbarIconSize(size: ToolbarControlSize): string {
  if (size === 'compact' || size === 'bubble') return 'size-3.5'
  return 'size-4'
}
