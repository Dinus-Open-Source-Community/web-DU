/** Huruf awal nama kursus untuk cover fallback saat gambar belum tersedia. */
export function getCourseInitial(name?: string | null): string {
  const initial = name?.trim().match(/[\p{L}\p{N}]/u)?.[0]

  return initial ? initial.toUpperCase() : '?'
}
