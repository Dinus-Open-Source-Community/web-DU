import { useEffect, useState } from 'react'
import {
  Camera,
  Eye,
  Filter,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { PageHeader } from '@/components/shared/Header'
import { TablePaginationFooter } from '@/components/shared/TablePaginationFooter'
import { GalleryFormDialog } from '@/components/shared/gallery/GalleryFormDialog'
import { GallerySkeleton } from '@/components/shared/gallery/GallerySkeleton'
import { NothingGalleryLottieIllustration } from '@/components/playful/NothingGalleryLottieIllustration'
import { ScrapbookCard } from '@/components/landing/GallerySection'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  appCardClassName,
  appShellGridOverlayClassName,
  appToolbarPrimaryButtonClassName,
} from '@/lib/design/app-shell-tokens'
import {
  useDummyGallery,
  type DummyGalleryFormValues,
  type DummyGalleryItem,
} from '@/lib/gallery/dummy-gallery'
import { resolveActionError } from '@/lib/Message'
import { cn } from '@/lib/utils'

type DialogState =
  | { mode: 'closed' }
  | { mode: 'create' }
  | { mode: 'edit'; item: DummyGalleryItem }

type DeleteState = { uid: string; caption: string } | null

export function GalleryManagementPanel() {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [variantFilter, setVariantFilter] = useState<string>('all')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(15)

  // Tunda request sampai user berhenti mengetik, lalu mulai lagi dari halaman 1.
  useEffect(() => {
    const nextSearch = searchInput.trim()
    if (nextSearch === debouncedSearch) return

    const timer = window.setTimeout(() => {
      setDebouncedSearch(nextSearch)
      setPage(1)
    }, 300)

    return () => window.clearTimeout(timer)
  }, [debouncedSearch, searchInput])

  const { items, meta, isLoading, error, reload, create, update, remove } = useDummyGallery({
    page,
    perPage: pageSize,
    search: debouncedSearch,
    variant: variantFilter,
  })

  const [dialogState, setDialogState] = useState<DialogState>({ mode: 'closed' })
  const [deleteTarget, setDeleteTarget] = useState<DeleteState>(null)
  const [previewItem, setPreviewItem] = useState<DummyGalleryItem | null>(null)

  const totalPages = Math.max(meta?.total_pages ?? 1, 1)
  const hasActiveFilters = debouncedSearch.length > 0 || variantFilter !== 'all'

  // Kalau hasil filter/penghapusan membuat halaman sekarang kosong, mundur ke
  // halaman terakhir yang masih ada.
  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const closeDialog = () => setDialogState({ mode: 'closed' })

  const resetFilters = () => {
    setSearchInput('')
    setDebouncedSearch('')
    setVariantFilter('all')
    setPage(1)
  }

  const previewIndex = previewItem ? items.findIndex((item) => item.uid === previewItem.uid) : -1

  const handleSubmit = async (values: DummyGalleryFormValues) => {
    if (dialogState.mode === 'edit') {
      await update(dialogState.item.uid, values)
    } else {
      await create(values)
      setPage(1)
    }
    closeDialog()
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader
          title="Manajemen Galeri"
          subtitle="Kelola foto dokumentasi kegiatan DKELAS untuk ditampilkan pada halaman beranda dan galeri publik."
          className="mb-0 min-w-0 flex-1 space-y-1.5"
        />
        <div className="flex shrink-0 items-center gap-2 self-start">
          <Button
            type="button"
            className={cn(appToolbarPrimaryButtonClassName, 'h-11 rounded-lg shadow-button')}
            onClick={() => setDialogState({ mode: 'create' })}
          >
            <Plus className="mr-2 size-4 stroke-[2.5]" aria-hidden />
            Tambah Foto
          </Button>
        </div>
      </div>

      {/* Toolbar: Search, Filters & View Toggle */}
      <div className="flex flex-col gap-3 rounded-2xl border-2 border-ink-900/10 bg-paper-white p-4 shadow-paper sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-full min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full min-w-0 sm:max-w-md sm:flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400"
              aria-hidden
            />
            <Input
              id="gallery-search"
              type="text"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Cari caption foto..."
              aria-label="Cari caption foto"
              enterKeyHint="search"
              className={cn(
                'h-11 rounded-xl border-ink-900/10 bg-paper-paper pl-10 text-sm shadow-none focus-visible:border-brand-blue focus-visible:ring-brand-blue/30 sm:h-10',
                searchInput ? 'pr-12 sm:pr-10' : undefined,
              )}
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('')
                  setDebouncedSearch('')
                  setPage(1)
                }}
                aria-label="Hapus kata kunci pencarian"
                className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-paper-panel hover:text-ink-800 focus-visible:ring-2 focus-visible:ring-brand-blue/40 focus-visible:outline-none sm:size-9"
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Filter className="hidden size-4 shrink-0 text-ink-400 sm:block" aria-hidden />
            <Select
              value={variantFilter}
              onValueChange={(val) => {
                setVariantFilter(val)
                setPage(1)
              }}
            >
              <SelectTrigger
                aria-label="Filter varian kartu"
                className="h-11 w-full min-w-0 rounded-xl border-ink-900/10 bg-paper-paper text-xs font-bold text-ink-800 sm:h-10 sm:w-[180px]"
              >
                <SelectValue placeholder="Semua Varian" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Varian</SelectItem>
                <SelectItem value="auto">Mode Otomatis (Auto)</SelectItem>
                <SelectItem value="0">0: Kertas Sobek</SelectItem>
                <SelectItem value="1">1: Notebook</SelectItem>
                <SelectItem value="2">2: Polaroid</SelectItem>
                <SelectItem value="3">3: Patch Kertas</SelectItem>
                <SelectItem value="4">4: Label Kraft</SelectItem>
                <SelectItem value="5">5: Kartu Pos</SelectItem>
              </SelectContent>
            </Select>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetFilters}
                aria-label="Reset pencarian dan filter"
                className="h-11 w-11 shrink-0 gap-1.5 rounded-xl border-ink-900/10 p-0 text-xs font-bold text-ink-700 shadow-none hover:bg-paper-paper sm:h-10 sm:w-auto sm:px-3"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">Reset</span>
              </Button>
            ) : null}
          </div>
        </div>

        {/* View toggle */}
        <div
          role="group"
          aria-label="Mode tampilan galeri"
          className="inline-flex w-full self-start rounded-lg border border-ink-900/10 bg-paper-paper p-1 sm:w-auto sm:self-auto"
        >
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Tampilan Grid Kartu"
            aria-pressed={viewMode === 'grid'}
            className={cn(
              'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-bold transition-all sm:min-h-8 sm:flex-none sm:px-2.5',
              viewMode === 'grid'
                ? 'bg-paper-white text-ink-900 shadow-xs'
                : 'text-ink-500 hover:text-ink-900',
            )}
            title="Tampilan Grid Kartu"
          >
            <LayoutGrid className="size-3.5" aria-hidden />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            aria-label="Tampilan Daftar Tabel"
            aria-pressed={viewMode === 'table'}
            className={cn(
              'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-bold transition-all sm:min-h-8 sm:flex-none sm:px-2.5',
              viewMode === 'table'
                ? 'bg-paper-white text-ink-900 shadow-xs'
                : 'text-ink-500 hover:text-ink-900',
            )}
            title="Tampilan Daftar Tabel"
          >
            <List className="size-3.5" aria-hidden />
            Tabel
          </button>
        </div>
      </div>

      {/* Content Area */}
      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 sm:h-8"
            onClick={() => void reload()}
          >
            Coba lagi
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <GallerySkeleton viewMode={viewMode} count={pageSize} />
      ) : items.length === 0 ? (
        error ? null : (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-ink-900/10 bg-paper-white px-6 py-16 text-center shadow-paper">
            <NothingGalleryLottieIllustration className="mb-4" />
            <h3 className="mb-2 text-xl font-bold text-ink-900">
              {hasActiveFilters ? 'Tidak ada foto yang cocok' : 'Belum ada foto galeri'}
            </h3>
            <p className="max-w-sm text-sm font-medium leading-relaxed text-ink-500">
              {hasActiveFilters
                ? 'Coba ubah kata kunci pencarian atau reset filter untuk menemukan foto.'
                : 'Tambahkan dokumentasi kegiatan pertama untuk ditampilkan di website.'}
            </p>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                className="mt-6 h-11 shrink-0 gap-2 rounded-xl border-2 border-ink-900/10 bg-paper-white px-5 font-semibold text-ink-800 shadow-none hover:bg-paper-paper"
                onClick={resetFilters}
              >
                <RotateCcw className="size-4" aria-hidden />
                Reset Pencarian & Filter
              </Button>
            ) : (
              <Button
                type="button"
                className={cn('mt-6', appToolbarPrimaryButtonClassName)}
                onClick={() => setDialogState({ mode: 'create' })}
              >
                <Plus className="mr-2 size-4" aria-hidden />
                Tambah Foto Pertama
              </Button>
            )}
          </div>
        )
      ) : viewMode === 'grid' ? (
        <div className="space-y-3.5">
          {/* Compact Responsive Grid */}
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5">
            {items.map((item) => {
              return (
                <article
                  key={item.uid}
                  className={cn(
                    appCardClassName,
                    'group flex min-w-0 flex-col overflow-hidden rounded-xl border-2 border-ink-900/10 bg-paper-white shadow-paper transition-transform duration-200 hover:-translate-y-0.5',
                  )}
                >
                  {/* Thumbnail Cover */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-ink-900/10 bg-paper-panel">
                    <img
                      src={item.src}
                      alt={item.caption}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />

                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      aria-label={`Pratinjau ${item.caption}`}
                      className="absolute right-2 bottom-2 inline-flex min-h-11 items-center gap-1 rounded border border-ink-900/10 bg-paper-white/90 px-2.5 py-1 text-[11px] font-bold text-ink-800 shadow-xs backdrop-blur-xs transition hover:bg-paper-white hover:text-brand-ink sm:min-h-0 sm:px-1.5 sm:py-0.5"
                    >
                      <Eye className="size-3" aria-hidden />
                      Pratinjau
                    </button>
                  </div>

                  {/* Info & Caption */}
                  <div className="flex flex-1 flex-col gap-2 p-3">
                    <div className="space-y-0.5">
                      <p className="line-clamp-2 text-xs font-bold text-ink-900" title={item.caption}>
                        {item.caption}
                      </p>
                    </div>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line-light pt-2 text-[10px] text-ink-400">
                      <span className="shrink-0">
                        {new Date(item.updatedAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      <div className="ml-auto flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Edit ${item.caption}`}
                          className="h-11 rounded-md border border-ink-900/10 px-2 text-[11px] font-bold text-ink-700 shadow-none hover:bg-paper-paper hover:text-ink-900 sm:h-7"
                          onClick={() => setDialogState({ mode: 'edit', item })}
                        >
                          <Pencil className="mr-1 size-3" aria-hidden />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Hapus ${item.caption}`}
                          className="size-11 rounded-md border border-ink-900/10 p-0 text-[11px] font-bold text-rose-600 shadow-none hover:border-rose-300 hover:bg-rose-50 sm:size-7"
                          onClick={() => setDeleteTarget({ uid: item.uid, caption: item.caption })}
                        >
                          <Trash2 className="size-3" aria-hidden />
                        </Button>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

          <div className="overflow-hidden rounded-2xl border-2 border-ink-900/10 bg-paper-white shadow-paper">
            <TablePaginationFooter
              page={page}
              totalPages={totalPages}
              total={meta?.total ?? items.length}
              totalLabel="foto dokumentasi"
              pageSize={pageSize}
              pageSizeOptions={[10, 15, 25, 50]}
              onPageChange={setPage}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize)
                setPage(1)
              }}
            />
          </div>
        </div>
      ) : (
        /* Table View */
        <div className="overflow-hidden rounded-2xl border-2 border-ink-900/10 bg-paper-white shadow-paper">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line-light bg-paper-paper text-xs font-bold uppercase tracking-wider text-ink-500">
                <tr>
                  <th scope="col" className="px-4 py-3.5 sm:px-5">
                    Foto
                  </th>
                  <th scope="col" className="px-4 py-3.5 sm:px-5">
                    Caption Cerita
                  </th>
                  <th scope="col" className="hidden px-5 py-3.5 md:table-cell">
                    Pembaruan
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right sm:px-5">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-light">
                {items.map((item) => {
                  return (
                    <tr key={item.uid} className="transition-colors hover:bg-paper-paper/50">
                      <td className="px-4 py-3 sm:px-5">
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          aria-label={`Pratinjau ${item.caption}`}
                          className="group relative block aspect-video w-20 overflow-hidden rounded-lg border border-ink-900/10 bg-paper-panel"
                        >
                          <img
                            src={item.src}
                            alt={item.caption}
                            loading="lazy"
                            decoding="async"
                            className="size-full object-cover transition-transform group-hover:scale-105"
                          />
                        </button>
                      </td>
                      <td className="max-w-md px-4 py-3 font-semibold text-ink-900 sm:px-5">
                        <p className="line-clamp-2">{item.caption}</p>
                      </td>
                      <td className="hidden px-5 py-3 whitespace-nowrap text-xs text-ink-500 md:table-cell">
                        {new Date(item.updatedAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap sm:px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Pratinjau ${item.caption}`}
                            className="size-11 rounded-lg border-2 border-ink-900/10 p-0 text-xs font-bold text-ink-700 hover:bg-paper-paper lg:h-8 lg:w-auto lg:px-2.5"
                            onClick={() => setPreviewItem(item)}
                          >
                            <Eye className="size-3.5 lg:mr-1" aria-hidden />
                            <span className="hidden lg:inline">Pratinjau</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Edit ${item.caption}`}
                            className="size-11 rounded-lg border-2 border-ink-900/10 p-0 text-xs font-bold text-ink-700 hover:bg-paper-paper lg:h-8 lg:w-auto lg:px-2.5"
                            onClick={() => setDialogState({ mode: 'edit', item })}
                          >
                            <Pencil className="size-3.5 lg:mr-1" aria-hidden />
                            <span className="hidden lg:inline">Edit</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Hapus ${item.caption}`}
                            className="size-11 rounded-lg border-2 border-ink-900/10 p-0 text-xs font-bold text-rose-600 hover:border-rose-300 hover:bg-rose-50 lg:size-8"
                            onClick={() => setDeleteTarget({ uid: item.uid, caption: item.caption })}
                          >
                            <Trash2 className="size-3.5" aria-hidden />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <TablePaginationFooter
            page={page}
            totalPages={totalPages}
            total={meta?.total ?? items.length}
            totalLabel="foto dokumentasi"
            pageSize={pageSize}
            pageSizeOptions={[10, 15, 25, 50]}
            onPageChange={setPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize)
              setPage(1)
            }}
          />
        </div>
      )}

      {/* Dialog Form Tambah / Edit */}
      <GalleryFormDialog
        open={dialogState.mode !== 'closed'}
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
        mode={dialogState.mode === 'edit' ? 'edit' : 'create'}
        item={dialogState.mode === 'edit' ? dialogState.item : null}
        onSubmit={handleSubmit}
      />

      {/* Dialog Konfirmasi Hapus */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Hapus foto dokumentasi?"
        description={
          deleteTarget
            ? `Foto "${deleteTarget.caption}" akan dihapus dari galeri dan tidak akan ditampilkan lagi di website.`
            : undefined
        }
        confirmLabel="Hapus Foto"
        cancelLabel="Batal"
        variant="destructive"
        onConfirm={async () => {
          if (!deleteTarget) return
          const uid = deleteTarget.uid
          const isLastItemOnPage = items.length === 1 && page > 1
          setDeleteTarget(null)
          try {
            await remove(uid)
            if (isLastItemOnPage) setPage((current) => Math.max(1, current - 1))
            toast.success('Foto dokumentasi berhasil dihapus.')
          } catch (err) {
            toast.error(resolveActionError(err, 'Gagal menghapus foto dokumentasi.'))
          }
        }}
      />

      {/* Modal Pratinjau Tampilan Scrapbook Asli (Ukuran Besar) */}
      <Dialog open={Boolean(previewItem)} onOpenChange={(open) => !open && setPreviewItem(null)}>
        <DialogContent className="max-w-3xl sm:max-w-4xl gap-0 overflow-hidden rounded-2xl border-2 border-ink-900/10 p-0 shadow-paper">
          <DialogHeader className="border-b border-line-light bg-paper-white px-6 py-4">
            <div className="flex items-center gap-2">
              <Camera className="size-4 text-brand-ink" aria-hidden />
              <DialogTitle className="line-clamp-1 text-base font-bold text-ink-900">
                Pratinjau Kartu Scrapbook (Tampilan Website)
              </DialogTitle>
            </div>
          </DialogHeader>
          {previewItem ? (
            <div className="relative max-h-[80vh] overflow-y-auto bg-paper-offwhite p-6 sm:p-10">
              <div aria-hidden className={appShellGridOverlayClassName} />
              <div className="relative z-[1] mx-auto w-full max-w-2xl">
                <ScrapbookCard
                  img={{
                    src: previewItem.src,
                    alt: previewItem.caption,
                    caption: previewItem.caption,
                    variant: previewItem.variant ?? undefined,
                  }}
                  globalIdx={previewIndex < 0 ? 0 : previewIndex}
                  aspect="aspect-[16/10]"
                />
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
