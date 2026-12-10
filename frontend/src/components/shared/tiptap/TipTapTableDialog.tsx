'use client'

import { useEffect, useState, type FormEvent } from 'react'
import type { Editor } from '@tiptap/core'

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

const MIN_SIZE = 1
const MAX_SIZE = 20

type TipTapTableDialogProps = {
  editor: Editor
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TipTapTableDialog({ editor, open, onOpenChange }: TipTapTableDialogProps) {
  const [rows, setRows] = useState('')
  const [cols, setCols] = useState('')

  useEffect(() => {
    if (!open) return
    setRows('')
    setCols('')
  }, [open])

  const rowCount = Number(rows)
  const colCount = Number(cols)
  const isValid =
    Number.isInteger(rowCount) &&
    rowCount >= MIN_SIZE &&
    rowCount <= MAX_SIZE &&
    Number.isInteger(colCount) &&
    colCount >= MIN_SIZE &&
    colCount <= MAX_SIZE

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isValid) return
    editor.chain().focus().insertTable({ rows: rowCount, cols: colCount, withHeaderRow: true }).run()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Sisipkan tabel</DialogTitle>
            <DialogDescription>
              Tentukan jumlah baris dan kolom tabel ({MIN_SIZE}–{MAX_SIZE}).
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-4">
            <div className="grid gap-1.5">
              <Label htmlFor="tiptap-table-rows" required>
                Baris
              </Label>
              <Input
                id="tiptap-table-rows"
                type="number"
                inputMode="numeric"
                min={MIN_SIZE}
                max={MAX_SIZE}
                required
                value={rows}
                onChange={(event) => setRows(event.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tiptap-table-cols" required>
                Kolom
              </Label>
              <Input
                id="tiptap-table-cols"
                type="number"
                inputMode="numeric"
                min={MIN_SIZE}
                max={MAX_SIZE}
                required
                value={cols}
                onChange={(event) => setCols(event.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={!isValid}>
              Sisipkan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
