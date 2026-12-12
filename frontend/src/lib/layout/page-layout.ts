/** Vertical stack — admin & mentor dashboard (satu jarak antar blok). */
export const dashboardPageStackClassName =
  'relative z-[1] flex w-full min-w-0 flex-col gap-6'

/** Shared shell padding — sm/md mobile, lg desktop (default). */
export const appPageContentClassName =
  'mx-auto flex w-full min-w-0  flex-col gap-6 px-4 py-5 sm:gap-7 sm:px-5 sm:py-6 md:px-6 md:py-7 lg:gap-8 lg:px-8 lg:py-10'

export const appPageContentCenteredClassName = `${appPageContentClassName} w-full`

export const appPageGutterClassName = 'px-4 sm:px-5 md:px-6 lg:px-8'

export const appPageSectionYClassName = 'py-5 sm:py-6 md:py-7 lg:py-10'

/** KPI / stat rows */
export const gridStatsClassName =
  'grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4'

/** Card grids (courses, users, certificates, …) — mobile 2 kolom per baris. */
export const gridCardsClassName =
  'grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4'

/** Two-column list grids */
export const gridListClassName = 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'

/** Main + sidebar column layouts */
export const gridMainSidebarClassName =
  'grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8'

export const gridMainSidebarWideClassName =
  'grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8'

/** Dashboard / analytics chart rows (main chart + side chart) */
export const gridDashboardChartsClassName =
  'grid grid-cols-1 gap-4 lg:grid-cols-3'
