import { useEffect, useState } from 'react'
import { Pencil } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { editLayout } from '@/lib/course-edit/edit-layout'

type RenameModuleDialogProps = {
  open: boolean
  currentTitle: string
  onOpenChange: (open: boolean) => void
  onRename: (title: string) => void | Promise<void>
  isSubmitting?: boolean
}

export function RenameModuleDialog({
  open,
  currentTitle,
  onOpenChange,
  onRename,
  isSubmitting = false,
}: RenameModuleDialogProps) {
  const [title, setTitle] = useState(currentTitle)

  useEffect(() => {
    if (open) {
      setTitle(currentTitle)
    }
  }, [open, currentTitle])

  const handleSubmit = async () => {
    try {
      await onRename(title.trim() || currentTitle)
      onOpenChange(false)
    } catch {
      // Dialog stays open so the user can retry.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={editLayout.dialogShell}>
        <div className={editLayout.dialogHeader}>
          <DialogHeader className="text-left">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl border-2 border-ink-900/10 bg-paper-paper text-ink-600">
                <Pencil className="size-5" />
              </span>
              <div>
                <DialogTitle className="text-base font-semibold text-ink-900">
                  Ubah nama modul
                </DialogTitle>
                <DialogDescription className={editLayout.body}>
                  Nama modul akan tampil di tab kurikulum.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="space-y-2 px-5 py-4 sm:px-6">
          <Label htmlFor="rename-module-title" className={editLayout.fieldLabel} required>
            Nama modul
          </Label>
          <Input
            id="rename-module-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            autoFocus
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                handleSubmit()
              }
            }}
          />
        </div>

        <DialogFooter className={editLayout.dialogFooter}>
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-sm border-2 border-ink-900/10"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Batal
          </Button>
          <Button
            type="button"
            className="h-10 rounded-sm"
            onClick={() => void handleSubmit()}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
