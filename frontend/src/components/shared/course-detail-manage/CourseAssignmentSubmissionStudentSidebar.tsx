import { format } from "date-fns";
import { id } from "date-fns/locale";
import { Search } from "lucide-react";
import type { UIEvent } from "react";
import { Link } from "react-router-dom";

import { Input } from "@/components/ui/input";
import { DataEmptyState } from "@/components/shared/DataEmptyState";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Initials } from "@/lib/func/func";
import { rosterRowKey } from "@/lib/course-detail/course-assignment-navigation";
import type { ICourseAssignmentRosterRow } from "@/lib/types/features/course-detail-assignments";
import { cn } from "@/lib/utils";

type CourseAssignmentSubmissionStudentSidebarProps = {
  rows: ICourseAssignmentRosterRow[];
  activeSubmissionUid: string | null;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  buildSubmissionDetailHref: (submissionUid: string) => string;
  isLoading?: boolean;
  /** Masih ada siswa berikutnya di server. */
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
};

/** Jarak (px) dari dasar daftar yang memicu muat halaman berikutnya. */
const LOAD_MORE_THRESHOLD_PX = 80;

export function CourseAssignmentSubmissionStudentSidebar({
  rows,
  activeSubmissionUid,
  searchQuery,
  onSearchQueryChange,
  buildSubmissionDetailHref,
  isLoading = false,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
}: CourseAssignmentSubmissionStudentSidebarProps) {
  const handleListScroll = (event: UIEvent<HTMLDivElement>) => {
    if (!hasMore || isLoadingMore) return
    const element = event.currentTarget
    const distanceToBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight
    if (distanceToBottom <= LOAD_MORE_THRESHOLD_PX) onLoadMore?.()
  }

  return (
    <div className="flex min-h-0 w-full flex-col">
      <div className="space-y-2 border-b border-line-light px-4 py-4">
        <p className="text-sm font-semibold text-ink-900">Daftar siswa</p>
        <Label htmlFor="submission-sidebar-search" className="sr-only">
          Cari siswa
        </Label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400"
            aria-hidden
          />
          <Input
            id="submission-sidebar-search"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            placeholder="Cari siswa..."
            className="h-9 bg-paper-white pl-9"
          />
        </div>
      </div>

      <div
        data-lenis-prevent
        className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]"
        onScroll={handleListScroll}
      >
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <DataEmptyState title="Tidak ada siswa yang cocok." className="py-6" />
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((row) => {
              const submission = row.submission;
              const rowKey = rosterRowKey(row);
              const isActive = rowKey === activeSubmissionUid;

              const content = (
                <>
                  {row.student.student_avatar_url ? (
                    <img
                      src={row.student.student_avatar_url}
                      alt={row.student.student_name}
                      className="size-9 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-ink-600">
                      {Initials(row.student.student_name)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-900">
                      {row.student.student_name}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {submission
                        ? format(
                            new Date(submission.submittedAt),
                            "d MMM yyyy HH:mm",
                            { locale: id },
                          )
                        : "Belum mengumpulkan"}
                    </p>
                  </div>
                </>
              );

              return (
                <li key={row.student.enrollment_uid}>
                  <Link
                    to={buildSubmissionDetailHref(rowKey)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 transition-colors",
                      !submission && "text-ink-500",
                      isActive
                        ? "bg-paper-paper text-ink-900 shadow-[inset_3px_0_0_0_var(--color-primary)]"
                        : "hover:bg-paper-paper/80",
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    {content}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {isLoadingMore ? (
          <p
            className="px-4 py-3 text-center text-xs font-medium text-ink-500"
            aria-live="polite"
          >
            Memuat siswa...
          </p>
        ) : null}
      </div>
    </div>
  );
}
