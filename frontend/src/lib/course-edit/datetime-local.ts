/** Backend memakai zero time untuk lesson yang belum punya jadwal. */
export const UNSCHEDULED_LESSON_ISO = '0001-01-01T00:00:00.000Z'

export function isUnsetLessonSchedule(iso?: string | null): boolean {
  if (!iso) return true

  const date = new Date(iso)
  return Number.isNaN(date.getTime()) || date.getUTCFullYear() < 1900
}

/** Normalisasi ISO jadwal: zero time dan nilai invalid menjadi string kosong. */
export function normalizeLessonScheduleIso(iso?: string | null): string {
  if (isUnsetLessonSchedule(iso)) return ''
  return new Date(iso as string).toISOString()
}

export function isoToDatetimeLocalValue(iso: string): string {
  if (isUnsetLessonSchedule(iso)) return ''

  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * Jadwal lesson disimpan backend sebagai wall-clock time dan endpoint kalender
 * menampilkannya apa adanya. Pakai komponen UTC agar input dan kalender sama.
 */
export function isoToWallClockValue(iso?: string | null): string {
  if (isUnsetLessonSchedule(iso)) return ''

  const date = new Date(iso as string)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
}

export function wallClockValueToIso(value: string): string | null {
  if (!value) return null

  const date = new Date(`${value}:00.000Z`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function wallClockToDate(iso?: string | null): Date | undefined {
  const value = isoToWallClockValue(iso)
  if (!value) return undefined

  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function getWallClockTimeFromIso(iso?: string | null): string {
  const value = isoToWallClockValue(iso)
  return value ? value.slice(11, 16) : '09:00'
}

export function mergeWallClockDateAndTimeToIso(
  date: Date,
  time: string,
): string | null {
  const [hours, minutes] = time.split(':').map((part) => Number.parseInt(part, 10))
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null

  const merged = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes),
  )
  return Number.isNaN(merged.getTime()) ? null : merged.toISOString()
}

export function getLessonScheduleValidationError(
  startIso?: string | null,
  endIso?: string | null,
): string | null {
  const start = normalizeLessonScheduleIso(startIso)
  const end = normalizeLessonScheduleIso(endIso)

  if (!start && !end) return null
  if (!start || !end) return 'Lengkapi waktu mulai dan selesai sesi'

  if (Date.parse(end) <= Date.parse(start)) {
    return 'Waktu selesai harus setelah waktu mulai'
  }

  return null
}

export function parseIsoToDate(iso: string | null | undefined): Date | undefined {
  if (!iso) return undefined

  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? undefined : date
}

export function getTimeStringFromIso(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '23:59'

  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function mergeDateAndTimeToIso(date: Date, time: string): string | null {
  const [hours, minutes] = time.split(':').map((part) => Number.parseInt(part, 10))
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null

  const merged = new Date(date)
  merged.setHours(hours, minutes, 0, 0)
  if (Number.isNaN(merged.getTime())) return null

  return merged.toISOString()
}

export function datetimeLocalToIso(value: string): string | null {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}
