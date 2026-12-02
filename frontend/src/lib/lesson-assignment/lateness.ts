export type SubmissionLateness = {
  isLate: boolean
  lateMs: number
  /** Contoh: "Terlambat 2 hari 3 jam". Null bila tidak terlambat. */
  label: string | null
}

function parseTimestamp(value: string): number | null {
  if (!value.trim()) return null
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) ? timestamp : null
}

export function formatLateDuration(lateMs: number): string {
  const totalMinutes = Math.floor(lateMs / 60_000)
  if (totalMinutes < 1) return 'kurang dari 1 menit'

  const days = Math.floor(totalMinutes / (24 * 60))
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60)
  const minutes = totalMinutes % 60

  if (days > 0) {
    return hours > 0 ? `${days} hari ${hours} jam` : `${days} hari`
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours} jam ${minutes} menit` : `${hours} jam`
  }
  return `${minutes} menit`
}

export function getSubmissionLateness(
  deadlineAt: string,
  submittedAt: string,
): SubmissionLateness {
  const deadline = parseTimestamp(deadlineAt)
  const submitted = parseTimestamp(submittedAt)
  if (deadline == null || submitted == null || submitted <= deadline) {
    return { isLate: false, lateMs: 0, label: null }
  }

  const lateMs = submitted - deadline
  return {
    isLate: true,
    lateMs,
    label: `Terlambat ${formatLateDuration(lateMs)}`,
  }
}
