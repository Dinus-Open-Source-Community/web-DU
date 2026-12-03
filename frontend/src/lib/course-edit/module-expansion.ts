/**
 * Modul aktif selalu terbuka. Satu modul target boleh ikut terbuka, dan target
 * itu berganti saat pengguna membuka modul lain.
 */
export function resolveExpandedModuleId(
  moduleId: string,
  activeModuleId: string | null,
  expandedModuleId: string | null,
): string | null {
  if (moduleId === activeModuleId) return moduleId
  return expandedModuleId === moduleId ? null : moduleId
}

export function isModuleExpanded(
  moduleId: string,
  activeModuleId: string | null,
  expandedModuleId: string | null,
): boolean {
  return moduleId === activeModuleId || moduleId === expandedModuleId
}
