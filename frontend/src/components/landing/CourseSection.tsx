import { useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  Star,
} from 'lucide-react'
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { cn } from '@/lib/utils'
import Reveal from '@/components/playful/Reveal'
import { useLandingMotion } from '@/components/playful/LandingMotion'
import { StickerTape, StickerStar, StickerSquiggle, StickerSparkle } from '@/components/playful/Stickers'
import { CourseCardCoverFallback } from '@/components/shared/CourseCardCoverFallback'
import { CourseCardProfiles } from '@/components/shared/CourseCardProfiles'
import { LANDING_COPY } from '@/lib/landing/copy'
import { useCourses } from '@/hooks/use-course'
import { apiLevelToUi } from '@/lib/course-form/level'
import { resolveCourseProfiles } from '@/lib/course-detail/course-profile'
import { ROUTES } from '@/lib/routes'
import { useAuth } from '@/providers/auth-provider'

const COURSES_QUERY_PARAMS = { page: 1, per_page: 4 } as const

const CARD_ACCENTS = [
  { bg: 'bg-note-mint' },
  { bg: 'bg-note-yellow' },
  { bg: 'bg-note-peach' },
  { bg: 'bg-note-sky' },
] as const

const TAPE_POSITIONS = [
  'absolute -top-2.5 left-6 -rotate-2',
  'absolute -top-2.5 right-6 rotate-2',
  'absolute -top-2.5 left-8 rotate-1',
  'absolute -top-2.5 right-8 -rotate-1',
]

export default function CourseSection() {
  const { course } = LANDING_COPY
  const { profile } = useAuth()
  const sectionRef = useRef<HTMLElement | null>(null)
  const reduceMotion = useReducedMotion()
  const landingMotion = useLandingMotion()
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'start 0.25'],
  })
  const rawY = useTransform(scrollYProgress, [0, 1], [72, 0])
  const y = useSpring(rawY, { stiffness: 120, damping: 24, mass: 0.35 })

  const { data, isLoading, isError } = useCourses(COURSES_QUERY_PARAMS)
  const courses = data?.courses?.slice(0, 4) ?? []

  const ownedCourseUids = useMemo(
    () =>
      new Set(
        (profile?.joined_courses ?? [])
          .filter(
            (joined) =>
              joined.enrollment_status === 'active' || joined.enrollment_status === 'completed',
          )
          .map((joined) => joined.uid),
      ),
    [profile?.joined_courses],
  )

  return (
    <section ref={sectionRef} id="program" className="relative overflow-hidden bg-paper-white">
      {/* Garis batas atas kertas */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-ink-900/90" />
      {/* Dekorasi doodle */}
      <StickerStar className="pointer-events-none absolute right-[4%] top-8 hidden size-10 rotate-12 opacity-80 md:block" />
      <StickerSparkle className="pointer-events-none absolute left-[3%] bottom-20 hidden size-8 opacity-70 md:block" />

      {/* Pola titik (dot grid) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage: 'radial-gradient(#050914 1.2px, transparent 1.2px)',
          backgroundSize: '22px 22px',
        }}
      />

      <motion.div
        style={reduceMotion || !landingMotion ? undefined : { y }}
        className="relative mx-auto max-w-7xl px-6 py-16 will-change-transform md:px-10 md:py-24 lg:py-28"
      >
        {/* Header asimetris: judul besar */}
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <Reveal y={32} className="max-w-2xl">
            <span className="inline-block rounded-sm border-2 border-ink-900 bg-note-yellow px-3.5 py-1 font-mono text-xs font-bold uppercase tracking-wider text-ink-900 shadow-button -rotate-2">
              {course.eyebrow}
            </span>
            <h2 className="mt-5 font-display text-[clamp(2.25rem,6vw,4.5rem)] font-bold leading-[0.98] text-ink-900 [text-wrap:balance]">
              {course.title}
            </h2>
            <StickerSquiggle className="mt-3 h-4 w-40" />
          </Reveal>

          <Reveal y={32} delay={0.1} className="shrink-0">
            <Link
              to={course.allHref}
              className="group/btn inline-flex h-12 items-center gap-2 rounded-2xl border-2 border-ink-900 bg-paper-white px-6 text-sm font-extrabold tracking-wider uppercase text-ink-900 shadow-button outline-none transition-all hover:bg-note-yellow focus-visible:ring-4 focus-visible:ring-brand-blue/50"
            >
              {course.allLabel}
              <ArrowRight className="size-5 transition-transform duration-300 group-hover/btn:translate-x-1" />
            </Link>
          </Reveal>
        </div>

        {/* Content Area: Loading, Error/Empty, atau 4-Card Compact Grid */}
        {isLoading ? (
          <div className="mt-10 grid grid-cols-2 gap-3 sm:mt-12 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {[0, 1, 2, 3].map((i) => {
              const tapeClass = TAPE_POSITIONS[i % TAPE_POSITIONS.length]
              return (
                <div
                  key={i}
                  className="relative flex h-full flex-col justify-between rounded-xl border-2 border-ink-900/20 bg-paper-white p-3 shadow-paper animate-pulse sm:rounded-[20px] sm:p-4"
                >
                  <StickerTape className={tapeClass} />
                  <div>
                    <div className="aspect-[16/10] w-full rounded-xl border border-ink-900/15 bg-paper-panel" />
                    <div className="mt-3 h-3.5 w-1/3 rounded bg-muted" />
                    <div className="mt-2.5 h-5 w-3/4 rounded bg-muted" />
                    <div className="mt-2 space-y-1.5">
                      <div className="h-3.5 w-full rounded bg-muted" />
                      <div className="h-3.5 w-2/3 rounded bg-muted" />
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-dashed border-ink-900/10 pt-3">
                    <div className="h-4 w-20 rounded bg-muted" />
                    <div className="size-7 rounded-lg border border-ink-900/10 bg-paper-panel" />
                  </div>
                </div>
              )
            })}
          </div>
        ) : isError || courses.length === 0 ? (
          <Reveal y={24} className="mt-10 sm:mt-12">
            <div className="mx-auto max-w-md py-10 text-center">
              <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-note-yellow text-ink-900">
                <BookOpen className="size-6 text-ink-900" />
              </div>
              <h3 className="font-display text-xl font-bold text-ink-900">
                {isError ? 'Gagal Memuat Program Belajar' : 'Program Sedang Disiapkan'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                {isError
                  ? 'Terjadi kendala saat menghubungkan ke server. Silakan muat ulang halaman atau jelajahi katalog kursus.'
                  : 'Program belajar terbaru sedang dalam proses kurasi. Silakan lihat katalog lengkap kami.'}
              </p>
            </div>
          </Reveal>
        ) : (
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {courses.map((item, i) => {
              const accent = CARD_ACCENTS[i % CARD_ACCENTS.length]
              const tapeClass = TAPE_POSITIONS[i % TAPE_POSITIONS.length]
              const levelLabel = apiLevelToUi(item.level)
              const detailHref = ROUTES.courseDetail(item.uid)
              const ratingValue = item.rating !== undefined ? Number(item.rating) : null
              const hasReviews = Boolean(ratingValue && ratingValue > 0 && item.total_reviews)
              const mentorProfiles = resolveCourseProfiles(item)
              const primaryMentor = mentorProfiles[0] ?? null
              const isEnrolled = ownedCourseUids.has(item.uid)

              return (
                <Reveal key={item.uid} y={32} delay={i * 0.06} className="h-full">
                  <article className="group relative flex h-full flex-col justify-between rounded-xl border-2 border-ink-900 bg-paper-white p-3 shadow-paper transition-[translate] sm:rounded-[20px] sm:p-4 duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
                    <Link
                      to={detailHref}
                      aria-label={`Lihat detail kursus ${item.title}`}
                      className="absolute inset-0 z-0 rounded-xl outline-none sm:rounded-[20px] focus-visible:ring-4 focus-visible:ring-brand-blue/50 focus-visible:ring-inset"
                    />
                    <StickerTape className={cn(tapeClass, 'pointer-events-none')} />

                    <div className="pointer-events-none relative z-1">
                      {/* Visual Cover Frame */}
                      <div
                        className={cn(
                          'relative aspect-[16/10] w-full overflow-hidden rounded-xl border-2 border-ink-900 shadow-2xs',
                          accent.bg,
                        )}
                      >
                        {/* Fallback huruf awal nama kursus */}
                        <CourseCardCoverFallback
                          name={item.title}
                          className="absolute inset-0 rounded-none bg-transparent p-3"
                          letterClassName="text-5xl text-ink-900/25"
                        />

                        {item.cover_url || item.thumbnail_url ? (
                          <img
                            src={item.cover_url || item.thumbnail_url}
                            alt={item.title}
                            loading="lazy"
                            className="relative z-1 h-full w-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none'
                            }}
                          />
                        ) : null}
                      </div>

                      {/* Metadata Bar (Level & Rating) */}
                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-ink-900/10 pb-2 text-xs font-bold">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-extrabold uppercase tracking-wider text-ink-600">
                            {levelLabel}
                          </span>
                          {isEnrolled && (
                            <span className="rounded border border-ink-900/30 bg-note-mint px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-ink-900">
                              Terdaftar
                            </span>
                          )}
                        </div>
                        {hasReviews ? (
                          <div className="flex items-center gap-1 text-ink-700">
                            <Star className="fill-note-yellow size-3 text-ink-900" />
                            <span className="font-mono text-[11px] font-bold">
                              {ratingValue?.toFixed(1)}
                            </span>
                            <span className="text-[10px] font-normal text-ink-400">
                              ({item.total_reviews})
                            </span>
                          </div>
                        ) : null}
                      </div>

                      {/* Course Title */}
                      <h3 className="mt-2.5 line-clamp-2 font-display text-sm font-bold leading-snug text-ink-900 sm:text-base">
                        {item.title}
                      </h3>

                      {/* Course Description */}
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-600">
                        {item.description || item.subtitle}
                      </p>
                    </div>

                    {/* Footer: Mentor & Action Arrow */}
                    <div className="pointer-events-none relative z-1 mt-4 flex items-center justify-between border-t border-dashed border-ink-900/15 pt-3">
                      {mentorProfiles.length > 1 ? (
                        <div className="pointer-events-auto min-w-0">
                          <CourseCardProfiles
                            profiles={mentorProfiles}
                            compact
                            showCount={false}
                          />
                        </div>
                      ) : primaryMentor ? (
                        <div className="flex items-center gap-2 min-w-0">
                          {primaryMentor.avatar_url ? (
                            <img
                              src={primaryMentor.avatar_url}
                              alt={primaryMentor.name}
                              className="size-5 shrink-0 rounded-full border border-ink-900 object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none'
                              }}
                            />
                          ) : (
                            <div className="grid size-5 shrink-0 place-items-center rounded-full border border-ink-900 bg-note-yellow font-mono text-[9px] font-bold text-ink-900">
                              {primaryMentor.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <span className="truncate text-xs font-bold text-ink-800">
                            {primaryMentor.name}
                          </span>
                        </div>
                      ) : (
                        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-ink-500">
                          DKelas
                        </span>
                      )}

                      <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-ink-900 bg-paper-white text-ink-900 shadow-2xs transition-all duration-200 group-hover:bg-note-yellow group-hover:translate-x-0.5">
                        <ArrowRight className="size-3.5" />
                      </span>
                    </div>
                  </article>
                </Reveal>
              )
            })}
          </div>
        )}
      </motion.div>
    </section>
  )
}
