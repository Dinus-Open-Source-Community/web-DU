/** Inisial nama untuk fallback avatar: "Fajar Aziz Kurniawan" -> "FA". */
export function getInitials(name?: string | null, maxLetters = 2): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, maxLetters).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

const ROLE_LABELS: Record<string, string> = {
  mentor: 'Mentor',
  student: 'Siswa',
  admin: 'Admin',
  super_admin: 'Super Admin',
}

/** Label peran dengan huruf besar di awal: "mentor" -> "Mentor". */
export function formatRoleLabel(role?: string | null): string {
  const value = role?.trim()
  if (!value) return ''

  return (
    ROLE_LABELS[value.toLowerCase()] ??
    value
      .replace(/[_-]+/g, ' ')
      .split(' ')
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  )
}

/** True bila src bukan kosong dan bukan logo default. */
export function isUsableAvatarSrc(src?: string | null): boolean {
  const value = src?.trim().toLowerCase()
  return Boolean(value) && !value!.includes('/logo.svg')
}
